<?php

use App\Http\Controllers\ChatApiController;
use Illuminate\Support\Facades\Route;

// Download / visualização segura de anexos do chat
Route::get('/atendimento/anexo/{id}', [ChatApiController::class, 'downloadAttachment'])->name('chat.attachment.download');

// Pré-visualização ao vivo dos templates HTML de e-mail (exclusivamente fora de produção)
Route::get('/preview-email/{type?}', function (string $type = 'first-access') {
    abort_if(app()->isProduction(), 404);

    $supportEmail = (string) config('mail.gio_support_address', 'giosuporte@obras.rj.gov.br');
    $loginUrl = (string) config('services.zimbra.app_login_url', 'http://localhost:5174/login');

    $views = [
        'first-access' => [
            'label' => 'Primeiro Acesso (Token)',
            'view' => 'emails.company-first-access-token',
            'data' => [
                'companyName' => 'EMPRESA EXEMPLO CONSTRUÇÕES LTDA',
                'cnpjFormatted' => '19.304.206/0001-33',
                'tokenSpaced' => '482 917',
                'expiresInMinutes' => 15,
                'supportEmail' => $supportEmail,
            ],
        ],
        'password-reset' => [
            'label' => 'Esqueceu sua Senha (Token)',
            'view' => 'emails.company-password-reset-token',
            'data' => [
                'companyName' => 'EMPRESA EXEMPLO CONSTRUÇÕES LTDA',
                'cnpjFormatted' => '19.304.206/0001-33',
                'tokenSpaced' => '735 204',
                'expiresInMinutes' => 15,
                'supportEmail' => $supportEmail,
            ],
        ],
        'welcome' => [
            'label' => 'Boas-vindas (Ativação)',
            'view' => 'emails.company-welcome',
            'data' => [
                'companyName' => 'EMPRESA EXEMPLO CONSTRUÇÕES LTDA',
                'cnpjFormatted' => '19.304.206/0001-33',
                'corporateEmail' => 'contato@empresaexemplo.com.br',
                'loginUrl' => $loginUrl,
                'supportEmail' => $supportEmail,
            ],
        ],
    ];

    $selectedKey = array_key_exists($type, $views) ? $type : 'first-access';
    $selected = $views[$selectedKey];
    $renderedEmail = view($selected['view'], $selected['data'])->render();

    $navLinks = '';
    foreach ($views as $key => $cfg) {
        $active = $key === $selectedKey;
        $style = $active
            ? 'background:#f97316;color:#ffffff;font-weight:700;'
            : 'background:rgba(255,255,255,0.12);color:#e2e8f0;font-weight:600;';
        $navLinks .= '<a href="/preview-email/' . $key . '" style="text-decoration:none;padding:6px 12px;border-radius:999px;font-size:12px;' . $style . '">' . e($cfg['label']) . '</a>';
    }

    $toolbar = '<div style="position:sticky;top:0;z-index:9999;background:#083b66;color:#fff;padding:10px 16px;display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;font-family:Segoe UI,Roboto,Arial,sans-serif;border-bottom:2px solid #f97316;">'
        . '<span style="font-size:12px;font-weight:700;color:#7dd3fc;margin-right:6px;">Preview E-mail GIO:</span>'
        . $navLinks
        . '</div>';

    return response(preg_replace('/(<body[^>]*>)/i', '$1' . $toolbar, $renderedEmail, 1));
});
