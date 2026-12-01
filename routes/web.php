<?php

use App\Http\Controllers\ChatApiController;
use Illuminate\Support\Facades\Route;

// Download / visualização segura de anexos do chat
Route::get('/atendimento/anexo/{id}', [ChatApiController::class, 'downloadAttachment'])->name('chat.attachment.download');

// Entrypoint da aplicação React (SPA) servida pelo Laravel
Route::get('/{any?}', function () {
    return view('app');
})->where('any', '^(?!api|atendimento/anexo|storage|up).*$')->name('chat.index');
