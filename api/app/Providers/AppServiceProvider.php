<?php

namespace App\Providers;

use App\Mail\Transport\ZimbraSoapTransport;
use App\Services\ZimbraSoapMailer;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Mail::extend('zimbra', function (): ZimbraSoapTransport {
            return new ZimbraSoapTransport($this->app->make(ZimbraSoapMailer::class));
        });
    }
}
