# VolunteerHub — Upgraded & Bug-Fixed Release

## What Was Fixed & Added

### 1. Photo Uploads & Photo Studio (`VolunteerHub-api` + `VolunteerHub-web`)
- **Fixed broken photo URLs**: Added `APP_URL=http://127.0.0.1:8000` and `FILESYSTEM_DISK=public` to `VolunteerHub-api/.env`, updated all model URL helpers (`Post`, `User`, `Event`, `Organization`, `BugReport`) to use `url('storage/...')`, added a safe `/storage/{path}` fallback route in `routes/web.php`, and added `resolveMediaUrl()` in `VolunteerHub-web`.
- **Upgraded Photo Studio uploader (`ImageUpload.jsx`)**: Drag-and-drop, click-to-browse, clipboard paste (`Cmd+V` / `Ctrl+V`), and 5 built-in filters (**Original**, **Warm Angkor**, **Mekong Fresh**, **Vivid**, **Classic B&W**) baked directly into the uploaded JPEG.
- **Quick Inline Photo Composer on Feed**: Share photos directly from the Home Feed without leaving the page.
- **Fullscreen Photo Lightbox**: Click any post photo, event cover, or gallery photo to view full-size or download.
- **Event Community Photo Wall**: `EventDetail` now displays all community photos linked to the event (`GET /events/{event}/posts`) plus a direct **Share a photo** button (`/create?event=<id>`).
- **Profile Photos Tab & Avatar Removal**: Profiles now include a dedicated **Photos** gallery tab, and `EditProfile` + `EventForm` + `PostCard` support removing or swapping existing photos.

### 2. Bug Fixes (`VolunteerHub-api` + `VolunteerHub-web` + `VolunteerHub-admin`)
- **Implemented missing Admin API endpoints**: Added `AdminController` and wired `/dashboard`, `/admin/approvals`, `/approvals/{type}/{id}/{approve|decline}`, `/admin/users`, `/admin/categories`, `/admin/reports`, `/admin/bug-reports`, and `DELETE /events/{event}` so `VolunteerHub-admin` works end-to-end.
- **Expanded CORS origins**: Added both `localhost` and `127.0.0.1` (ports 5173–5175) in `config/cors.php`.
- **Fixed frontend UI bugs**:
  - `PostCard` `...` menu now closes when clicking outside, and owners can edit posts inline (text + photo).
  - `CommentList` lets owners delete their own comments.
  - `MiniProfile` displays the real role (`Organizer` vs `Volunteer`) instead of hardcoding `Volunteer`.
  - Elephant Help Card now opens a working Bug Report modal (with optional screenshot upload) wired to `POST /bug-reports`.
  - Fixed dead "Forgot password?" link in `Login.jsx` and state reset in `AuthContext.jsx`.

### 3. Unique Cambodia-Inspired Features
- **Cambodian Volunteer Impact Ranks**: *Seedling (ពន្លក)* → *Lotus Helper (ឈូកសហគមន៍)* → *Mekong Steward (អ្នកថែទាំមេគង្គ)* → *Banyan Pillar (សសរពោធិ៍)* → *Angkor Guardian (អ្នកការពារអង្គរ)* shown on the Feed and Profile.
- **Dark Mode + Warm Daylight Theme**: Toggleable from the topbar or Settings, persisted in `localStorage`.

## Quick Start (after unzipping)
1. **Backend (`VolunteerHub-api`)**:
   ```bash
   cd VolunteerHub-api
   composer install        # if vendor/ is not already present
   php artisan migrate
   php artisan storage:link
   php artisan serve
   ```
2. **Web (`VolunteerHub-web`)**:
   ```bash
   cd VolunteerHub-web
   npm install             # if node_modules/ is not already present
   npm run dev
   ```
3. **Admin (`VolunteerHub-admin`)**:
   ```bash
   cd VolunteerHub-admin
   npm install             # if node_modules/ is not already present
   npm run dev
   ```
