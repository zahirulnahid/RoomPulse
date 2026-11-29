<?php

use App\Models\User;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

// php artisan roomstudy:user researcher@example.com "Your Name"
Artisan::command('roomstudy:user {email} {name?} {--password=}', function (string $email, ?string $name = null) {
    $password = $this->option('password') ?: Str::password(14, symbols: false);
    $user = User::updateOrCreate(['email' => $email], [
        'name' => $name ?: Str::before($email, '@'),
        'password' => Hash::make($password),
    ]);
    $this->info(($user->wasRecentlyCreated ? 'Created' : 'Updated')." dashboard user {$user->email}");
    if (! $this->option('password')) {
        $this->line("Password: $password");
    }
})->purpose('Create or reset a researcher login for the dashboard');

// php artisan roomstudy:keys  -> generates random ingest key + read token for .env
Artisan::command('roomstudy:keys', function () {
    $this->line('ROOMSTUDY_INGEST_KEY='.Str::random(40));
    $this->line('ROOMSTUDY_READ_TOKEN='.Str::random(40));
    $this->comment('Put these in .env, then put the ingest key in the firmware (INGEST_KEY).');
})->purpose('Generate random API keys');
