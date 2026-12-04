<?php

use Illuminate\Support\Facades\Route;

/*
 * .htaccess Laravel tidak meneruskan permintaan ke index.php bila alamatnya
 * adalah folder yang ada di public/ (RewriteCond %{REQUEST_FILENAME} !-d).
 * Di hosting Apache/LiteSpeed, folder public/data membuat halaman /data
 * menjadi 403 Forbidden. Test ini mencegah bentrokan serupa.
 */
test('tidak ada folder di public yang menutupi rute halaman', function () {
    $clashes = collect(Route::getRoutes()->getRoutes())
        ->filter(fn ($route) => in_array('GET', $route->methods(), true))
        ->map(fn ($route) => trim($route->uri(), '/'))
        ->filter(fn (string $uri) => $uri !== '' && ! str_contains($uri, '{'))
        ->filter(fn (string $uri) => is_dir(public_path($uri)))
        ->values()
        ->all();

    expect($clashes)->toBe([]);
});
