<?php

use App\Http\Controllers\ChatApiController;
use Illuminate\Support\Facades\Route;

// Download / visualização segura de anexos do chat
Route::get('/atendimento/anexo/{id}', [ChatApiController::class, 'downloadAttachment'])->name('chat.attachment.download');
