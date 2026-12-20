<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

/**
 * Fallback media server for storage/app/public so uploaded photos (posts, avatars,
 * event covers, bug screenshots) always load even when the public/storage symlink
 * has not been recreated after copying or unzipping the project.
 */
Route::get('/storage/{path}', function (string $path) {
    $root = realpath(storage_path('app/public'));
    if ($root === false) {
        abort(404);
    }

    $full = realpath($root.DIRECTORY_SEPARATOR.ltrim($path, '/'));
    if ($full === false || ! str_starts_with($full, $root.DIRECTORY_SEPARATOR) || ! is_file($full)) {
        abort(404);
    }

    return response()->file($full, [
        'Cache-Control' => 'public, max-age=31536000',
    ]);
})->where('path', '.*');
