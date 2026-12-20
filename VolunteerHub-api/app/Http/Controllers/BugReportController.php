<?php

namespace App\Http\Controllers;

use App\Models\BugReport;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class BugReportController extends Controller
{
    /** POST /bug-reports — optional screenshot photo upload */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'message' => ['required', 'string', 'min:5', 'max:2000'],
            'page_url' => ['nullable', 'string', 'max:500'],
            'screenshot' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $data = [
            'user_id' => $request->user()?->id,
            'message' => $validated['message'],
            'page_url' => $validated['page_url'] ?? null,
        ];

        if ($request->hasFile('screenshot') && Schema::hasColumn('bug_reports', 'screenshot_path')) {
            $data['screenshot_path'] = $request->file('screenshot')->store('bug-reports', 'public');
        }

        $report = BugReport::create($data);

        return response()->json([
            'data' => [
                'id' => $report->id,
                'message' => $report->message,
                'page_url' => $report->page_url,
                'screenshot_url' => $report->screenshotUrl(),
                'status' => $report->status,
                'created_at' => $report->created_at?->toIso8601String(),
            ],
        ], 201);
    }
}
