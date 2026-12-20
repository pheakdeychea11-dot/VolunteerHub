<?php

namespace App\Http\Controllers\Admin;

use App\Enums\BugReportStatus;
use App\Enums\ContentStatus;
use App\Enums\EventStatus;
use App\Enums\HourLogStatus;
use App\Enums\OrganizationStatus;
use App\Enums\ReportStatus;
use App\Enums\Role;
use App\Enums\UserStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\AuthorResource;
use App\Http\Resources\CategoryResource;
use App\Http\Resources\EventResource;
use App\Http\Resources\UserResource;
use App\Models\BugReport;
use App\Models\Category;
use App\Models\Comment;
use App\Models\Event;
use App\Models\HourLog;
use App\Models\Organization;
use App\Models\Post;
use App\Models\Report;
use App\Models\User;
use App\Notifications\HoursReviewed;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AdminController extends Controller
{
    /** GET /dashboard */
    public function dashboard(Request $request): JsonResponse
    {
        $counts = $this->approvalCounts();

        $upcomingEvents = Event::forViewer($request->user())
            ->published()
            ->where('starts_at', '>=', now()->startOfDay())
            ->orderBy('starts_at')
            ->limit(6)
            ->get();

        // Last 6 months of approved volunteer hours
        $hoursPerMonth = [];
        for ($i = 5; $i >= 0; $i--) {
            $month = now()->subMonths($i);
            $hours = (float) HourLog::where('status', HourLogStatus::Approved)
                ->whereBetween('created_at', [$month->copy()->startOfMonth(), $month->copy()->endOfMonth()])
                ->sum('hours');
            $hoursPerMonth[] = [
                'label' => $month->format('M'),
                'hours' => $hours,
            ];
        }

        return response()->json([
            'data' => [
                'stats' => [
                    'totalVolunteers' => User::where('role', Role::Volunteer)->count(),
                    'totalOrganizers' => User::where('role', Role::Organizer)->count(),
                    'activeEvents' => Event::whereIn('status', [EventStatus::Open, EventStatus::Full])
                        ->where('starts_at', '>=', now())
                        ->count(),
                    'hoursLogged' => (float) HourLog::where('status', HourLogStatus::Approved)->sum('hours'),
                    'pendingApprovals' => $counts['total'],
                    'pendingByType' => $counts,
                ],
                'upcomingEvents' => EventResource::collection($upcomingEvents)->resolve($request),
                'approvals' => array_slice($this->buildApprovalsList(null), 0, 5),
                'hoursPerMonth' => $hoursPerMonth,
            ],
        ]);
    }

    /** GET /admin/approvals?type=hour_log|organization|event */
    public function approvals(Request $request): JsonResponse
    {
        $type = $request->input('type') ?: null;

        return response()->json([
            'data' => $this->buildApprovalsList($type),
            'meta' => ['counts' => $this->approvalCounts()],
        ]);
    }

    /** POST /approvals/{type}/{id}/{decision} */
    public function reviewApproval(Request $request, string $type, int $id, string $decision): JsonResponse
    {
        $approve = $decision === 'approve';

        match ($type) {
            'organization' => (function () use ($id, $approve) {
                $org = Organization::findOrFail($id);
                $org->update([
                    'status' => $approve ? OrganizationStatus::Approved : OrganizationStatus::Rejected,
                    'verified' => $approve,
                ]);
            })(),
            'event' => (function () use ($id, $approve) {
                $event = Event::findOrFail($id);
                $event->update([
                    'status' => $approve ? EventStatus::Open : EventStatus::Rejected,
                ]);
            })(),
            'hour_log' => (function () use ($request, $id, $approve) {
                $log = HourLog::with(['user', 'event'])->findOrFail($id);
                $log->update([
                    'status' => $approve ? HourLogStatus::Approved : HourLogStatus::Declined,
                    'reviewed_by' => $request->user()->id,
                    'reviewed_at' => now(),
                ]);
                if ($log->user && $log->event) {
                    $log->user->notify(new HoursReviewed($log));
                }
            })(),
            default => abort(404, 'Unknown approval type.'),
        };

        return response()->json([
            'data' => ['ok' => true],
            'meta' => ['counts' => $this->approvalCounts()],
        ]);
    }

    /** GET /admin/users */
    public function users(Request $request)
    {
        $query = User::query()->withProfileStats($request->user());

        if ($search = trim((string) $request->input('search'))) {
            $like = '%'.mb_strtolower($search).'%';
            $query->where(fn ($q) => $q
                ->whereRaw('LOWER(name) LIKE ?', [$like])
                ->orWhereRaw('LOWER(username) LIKE ?', [$like])
                ->orWhereRaw('LOWER(email) LIKE ?', [$like]));
        }

        if ($request->filled('role')) {
            $query->where('role', $request->string('role'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        return UserResource::collection($query->latest()->paginate(20)->withQueryString());
    }

    /** POST /admin/users/{user}/block */
    public function blockUser(Request $request, User $user): UserResource
    {
        if ($user->id === $request->user()->id || $user->isAdmin()) {
            abort(422, 'Cannot block this account.');
        }

        $user->update(['status' => UserStatus::Blocked]);
        $user->tokens()->delete();

        return new UserResource(User::withProfileStats($request->user())->findOrFail($user->id));
    }

    /** POST /admin/users/{user}/unblock */
    public function unblockUser(Request $request, User $user): UserResource
    {
        $user->update(['status' => UserStatus::Active]);

        return new UserResource(User::withProfileStats($request->user())->findOrFail($user->id));
    }

    /** GET /admin/categories */
    public function categories()
    {
        $cats = Category::query()->withCount('events')->orderBy('name_en')->get();

        return CategoryResource::collection($cats);
    }

    /** POST /admin/categories */
    public function storeCategory(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name_en' => ['required', 'string', 'max:50'],
            'name_km' => ['nullable', 'string', 'max:50'],
        ]);

        $slug = Str::slug($data['name_en']) ?: 'cat-'.Str::random(6);
        $cat = Category::firstOrCreate(
            ['slug' => $slug],
            ['name_en' => trim($data['name_en']), 'name_km' => trim((string) ($data['name_km'] ?: $data['name_en']))]
        );
        $cat->loadCount('events');

        return (new CategoryResource($cat))->response()->setStatusCode(201);
    }

    /** PUT /admin/categories/{category} */
    public function updateCategory(Request $request, Category $category): CategoryResource
    {
        $data = $request->validate([
            'name_en' => ['required', 'string', 'max:50'],
            'name_km' => ['nullable', 'string', 'max:50'],
        ]);

        $category->update([
            'name_en' => trim($data['name_en']),
            'name_km' => trim((string) ($data['name_km'] ?: $data['name_en'])),
        ]);
        $category->loadCount('events');

        return new CategoryResource($category);
    }

    /** DELETE /admin/categories/{category} */
    public function destroyCategory(Category $category): JsonResponse
    {
        $category->delete();

        return response()->json(['data' => ['message' => 'Category deleted.']]);
    }

    /** DELETE /events/{event} (admin) */
    public function destroyEvent(Event $event): JsonResponse
    {
        if ($event->cover_path) {
            Storage::disk('public')->delete($event->cover_path);
        }
        $event->delete();

        return response()->json(['data' => ['message' => 'Event deleted.']]);
    }

    /** GET /admin/reports */
    public function reports(Request $request): JsonResponse
    {
        $status = $request->input('status', 'open');
        $paginator = Report::query()
            ->with(['reporter.organization', 'reportable'])
            ->when($status, fn ($q) => $q->where('status', $status))
            ->latest()
            ->paginate(20);

        $items = collect($paginator->items())->map(function (Report $r) use ($request) {
            $target = $r->reportable;
            $targetData = null;

            if ($target instanceof Post) {
                $target->loadMissing('user.organization');
                $targetData = [
                    'id' => $target->id,
                    'text' => $target->body,
                    'status' => $target->status,
                    'author' => $target->user ? (new AuthorResource($target->user))->resolve($request) : null,
                ];
            } elseif ($target instanceof Comment) {
                $target->loadMissing('user.organization');
                $targetData = [
                    'id' => $target->id,
                    'post_id' => $target->post_id,
                    'text' => $target->body,
                    'status' => $target->status,
                    'author' => $target->user ? (new AuthorResource($target->user))->resolve($request) : null,
                ];
            } elseif ($target instanceof User) {
                $target->loadMissing('organization');
                $targetData = [
                    'id' => $target->id,
                    'text' => $target->bio,
                    'status' => $target->status,
                    'author' => (new AuthorResource($target))->resolve($request),
                ];
            }

            return [
                'id' => $r->id,
                'type' => $r->reportable_type,
                'reason' => $r->reason,
                'status' => $r->status,
                'reporter' => $r->reporter ? (new AuthorResource($r->reporter))->resolve($request) : null,
                'target' => $targetData,
                'created_at' => $r->created_at?->toIso8601String(),
            ];
        })->all();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /** POST /admin/reports/{report}/resolve */
    public function resolveReport(Request $request, Report $report): JsonResponse
    {
        $action = $request->validate(['action' => ['required', 'in:hide_content,block_user,dismiss']])['action'];
        $target = $report->reportable;

        if ($action === 'hide_content' && ($target instanceof Post || $target instanceof Comment)) {
            $target->update(['status' => ContentStatus::Hidden]);
            $report->update(['status' => ReportStatus::Resolved]);
        } elseif ($action === 'block_user') {
            $owner = $target instanceof User ? $target : $target?->user;
            if ($owner && ! $owner->isAdmin()) {
                $owner->update(['status' => UserStatus::Blocked]);
                $owner->tokens()->delete();
            }
            $report->update(['status' => ReportStatus::Resolved]);
        } else {
            $report->update(['status' => ReportStatus::Dismissed]);
        }

        return response()->json(['data' => ['status' => $report->status]]);
    }

    /** GET /admin/bug-reports */
    public function bugReports(Request $request): JsonResponse
    {
        $status = $request->input('status', 'open');
        $paginator = BugReport::query()
            ->with('user.organization')
            ->when($status, fn ($q) => $q->where('status', $status))
            ->latest()
            ->paginate(20);

        $items = collect($paginator->items())->map(fn (BugReport $b) => [
            'id' => $b->id,
            'message' => $b->message,
            'page_url' => $b->page_url,
            'screenshot_url' => $b->screenshotUrl(),
            'status' => $b->status,
            'user' => $b->user ? (new AuthorResource($b->user))->resolve($request) : null,
            'created_at' => $b->created_at?->toIso8601String(),
        ])->all();

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /** POST /admin/bug-reports/{bugReport}/fixed */
    public function fixBugReport(BugReport $bugReport): JsonResponse
    {
        $bugReport->update(['status' => BugReportStatus::Fixed]);

        return response()->json(['data' => ['status' => $bugReport->status]]);
    }

    private function approvalCounts(): array
    {
        $org = Organization::where('status', OrganizationStatus::Pending)->count();
        $ev = Event::where('status', EventStatus::Pending)->count();
        $hl = HourLog::where('status', HourLogStatus::Pending)->count();

        return [
            'organization' => $org,
            'event' => $ev,
            'hour_log' => $hl,
            'total' => $org + $ev + $hl,
        ];
    }

    private function buildApprovalsList(?string $type): array
    {
        $items = [];

        if (! $type || $type === 'organization') {
            foreach (Organization::with('user')->where('status', OrganizationStatus::Pending)->latest()->get() as $org) {
                $items[] = [
                    'type' => 'organization',
                    'id' => $org->id,
                    'title' => $org->name,
                    'subtitle' => $org->user ? "{$org->user->name} (@{$org->user->username})" : 'Organization',
                    'details' => $org->description,
                    'link' => $org->user ? "/u/{$org->user->username}" : null,
                    'created_at' => $org->created_at?->toIso8601String(),
                ];
            }
        }

        if (! $type || $type === 'event') {
            foreach (Event::with('organization')->where('status', EventStatus::Pending)->latest()->get() as $ev) {
                $items[] = [
                    'type' => 'event',
                    'id' => $ev->id,
                    'title' => $ev->title,
                    'subtitle' => ($ev->organization?->name ?? 'Organizer').' · '.$ev->location,
                    'details' => Str::limit($ev->description, 160),
                    'link' => "/events/{$ev->id}",
                    'created_at' => $ev->created_at?->toIso8601String(),
                ];
            }
        }

        if (! $type || $type === 'hour_log') {
            foreach (HourLog::with(['user', 'event.organization'])->where('status', HourLogStatus::Pending)->latest()->get() as $hl) {
                $items[] = [
                    'type' => 'hour_log',
                    'id' => $hl->id,
                    'title' => ($hl->user?->name ?? 'Volunteer').' · '.(float) $hl->hours.' h',
                    'subtitle' => ($hl->event?->title ?? 'Event').' · '.($hl->event?->organization?->name ?? ''),
                    'details' => null,
                    'link' => $hl->event ? "/events/{$hl->event->id}" : null,
                    'created_at' => $hl->created_at?->toIso8601String(),
                ];
            }
        }

        usort($items, fn ($a, $b) => strcmp((string) $b['created_at'], (string) $a['created_at']));

        return $items;
    }
}
