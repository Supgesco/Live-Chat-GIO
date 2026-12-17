<?php

use App\Http\Controllers\ChatApiController;
use App\Http\Controllers\CompanyAuthController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::prefix('auth/company')->group(function () {
        Route::post('/login', [CompanyAuthController::class, 'login'])
            ->middleware('throttle:12,1,company_login')
            ->name('api.auth.company.login');
        Route::post('/first-access/request-token', [CompanyAuthController::class, 'requestFirstAccessToken'])
            ->middleware('throttle:6,1,company_first_access_request')
            ->name('api.auth.company.first-access.request-token');
        Route::post('/first-access/verify-token', [CompanyAuthController::class, 'verifyFirstAccessToken'])
            ->middleware('throttle:10,1,company_first_access_verify')
            ->name('api.auth.company.first-access.verify-token');
        Route::post('/first-access/complete', [CompanyAuthController::class, 'register'])
            ->middleware('throttle:10,1,company_first_access_complete')
            ->name('api.auth.company.first-access.complete');
        Route::post('/register', [CompanyAuthController::class, 'register'])
            ->middleware('throttle:10,1,company_first_access_complete')
            ->name('api.auth.company.register');
        Route::post('/forgot-password/request-token', [CompanyAuthController::class, 'requestPasswordResetToken'])
            ->middleware('throttle:6,1,company_forgot_password_request')
            ->name('api.auth.company.forgot-password.request-token');
        Route::post('/forgot-password/verify-token', [CompanyAuthController::class, 'verifyPasswordResetToken'])
            ->middleware('throttle:10,1,company_forgot_password_verify')
            ->name('api.auth.company.forgot-password.verify-token');
        Route::post('/forgot-password/reset', [CompanyAuthController::class, 'resetPassword'])
            ->middleware('throttle:10,1,company_forgot_password_reset')
            ->name('api.auth.company.forgot-password.reset');
        Route::post('/logout', [CompanyAuthController::class, 'logout'])
            ->name('api.auth.company.logout');
    });

    Route::prefix('chat')->group(function () {
        Route::get('/bootstrap', [ChatApiController::class, 'bootstrap'])->name('api.chat.bootstrap');
        Route::get('/history-analytics', [ChatApiController::class, 'chatHistoryAnalytics'])->name('api.chat.history-analytics');
        Route::get('/conversations', [ChatApiController::class, 'index'])->name('api.chat.index');
        Route::get('/conversations/{id}', [ChatApiController::class, 'show'])->name('api.chat.show');
        Route::post('/company-intake', [ChatApiController::class, 'companyIntake'])->name('api.chat.intake');
        Route::post('/conversations/{id}/messages', [ChatApiController::class, 'sendMessage'])->name('api.chat.message');
        Route::post('/conversations/{id}/messages/{messageId}/start-edit', [ChatApiController::class, 'startEditMessage'])->name('api.chat.message.start-edit');
        Route::post('/conversations/{id}/messages/{messageId}/cancel-edit', [ChatApiController::class, 'cancelEditMessage'])->name('api.chat.message.cancel-edit');
        Route::patch('/conversations/{id}/messages/{messageId}', [ChatApiController::class, 'updateMessage'])->name('api.chat.message.update');
        Route::delete('/conversations/{id}/messages/{messageId}', [ChatApiController::class, 'deleteMessage'])->name('api.chat.message.delete');
        Route::post('/conversations/{id}/forward', [ChatApiController::class, 'forwardSector'])->name('api.chat.forward');
        Route::post('/conversations/{id}/close', [ChatApiController::class, 'closeTicket'])->name('api.chat.close');
        Route::delete('/conversations/{id}', [ChatApiController::class, 'trashConversation'])->name('api.chat.trash');
        Route::post('/conversations/{id}/restore', [ChatApiController::class, 'restoreConversation'])->name('api.chat.restore');
        Route::delete('/conversations/{id}/permanent', [ChatApiController::class, 'forceDeleteConversation'])->name('api.chat.force-delete');
        Route::post('/conversations/{id}/clear', [ChatApiController::class, 'clearConversation'])->name('api.chat.clear.one');
        Route::post('/conversations/clear', [ChatApiController::class, 'clearAll'])->name('api.chat.clear');
    });

    Route::prefix('gio')->group(function () {
        Route::get('/status', [ChatApiController::class, 'gioStatus'])->name('api.gio.status');
        Route::get('/companies/dashboard', [ChatApiController::class, 'gioCompaniesDashboard'])->name('api.gio.companies.dashboard');
        Route::get('/companies', [ChatApiController::class, 'gioCompanies'])->name('api.gio.companies');
        Route::get('/companies/{empresaId}/projects', [ChatApiController::class, 'gioCompanyProjects'])->name('api.gio.company.projects');
        Route::get('/projects', [ChatApiController::class, 'gioProjects'])->name('api.gio.projects');
        Route::get('/contracts', [ChatApiController::class, 'gioContracts'])->name('api.gio.contracts');
    });
});
