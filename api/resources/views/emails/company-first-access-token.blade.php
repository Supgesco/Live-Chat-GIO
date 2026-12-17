@php
  $digits = preg_split('//u', preg_replace('/\D+/', '', (string) $tokenSpaced), -1, PREG_SPLIT_NO_EMPTY) ?: [];
@endphp
@component('emails.partials.gio-email-shell', [
  'emailTitle' => 'Código de Validação — GIO Empresas',
  'emailKicker' => 'Ativação de Conta Corporativa',
  'emailHeading' => 'Validação de Primeiro Acesso',
  'emailIcon' => '🔐',
  'supportEmail' => $supportEmail,
])
  <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#334155;">
    Olá! Recebemos uma solicitação de ativação de primeiro acesso no portal <strong>GIO Empresas</strong> para a empresa cadastrada na SEIOP:
  </p>

  <!-- Card da Empresa -->
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;background-color:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #f97316;border-radius:12px;">
    <tr>
      <td style="padding:14px 16px;">
        <p style="margin:0 0 3px;font-size:10px;font-weight:800;letter-spacing:0.09em;text-transform:uppercase;color:#f97316;">
          Empresa identificada no GIO
        </p>
        <p style="margin:0;font-size:14px;font-weight:800;color:#0f172a;">{{ $companyName }}</p>
        <p style="margin:6px 0 0;font-size:12px;font-family:Consolas,'Courier New',monospace;color:#475569;">
          <span style="background-color:#e2e8f0;color:#1e293b;padding:2px 7px;border-radius:6px;font-weight:700;">CNPJ {{ $cnpjFormatted }}</span>
        </p>
      </td>
    </tr>
  </table>

  <!-- Painel do Código OTP em 6 Caixas Individuais -->
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px;background-color:#f0f9ff;border:1px solid #bae6fd;border-radius:14px;">
    <tr>
      <td align="center" style="padding:20px 16px;">
        <p style="margin:0 0 12px;font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.1em;color:#0369a1;">
          Seu código de validação
        </p>

        @if (count($digits) === 6)
          <table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:0 auto 12px;">
            <tr>
              @foreach ($digits as $digit)
                <td style="padding:0 4px;">
                  <div style="width:42px;height:50px;line-height:50px;text-align:center;background-color:#ffffff;border:2px solid #005a92;border-radius:10px;font-size:26px;font-weight:800;font-family:Consolas,'Courier New',monospace;color:#083b66;box-shadow:0 3px 8px rgba(0,90,146,0.12);">
                    {{ $digit }}
                  </div>
                </td>
              @endforeach
            </tr>
          </table>
        @endif

        <p style="margin:0 0 10px;font-size:13px;font-family:Consolas,'Courier New',monospace;font-weight:700;letter-spacing:0.18em;color:#083b66;">
          {{ $tokenSpaced }}
        </p>

        <span style="display:inline-block;background-color:#ffffff;border:1px solid #bae6fd;border-radius:999px;padding:4px 12px;font-size:11.5px;font-weight:700;color:#0369a1;">
          ⏱ Uso único · Expira em {{ $expiresInMinutes }} minutos
        </span>
      </td>
    </tr>
  </table>

  <p style="margin:0 0 18px;font-size:13px;line-height:1.65;color:#475569;text-align:center;">
    Digite este código na tela de <strong>Primeiro acesso</strong> do GIO Empresas para confirmar sua identidade e definir sua senha corporativa.
  </p>

  <!-- Aviso de Segurança -->
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#fffbeb;border:1px solid #fde68a;border-radius:10px;">
    <tr>
      <td style="padding:12px 14px;font-size:12px;line-height:1.55;color:#92400e;">
        <strong>🛡 Segurança:</strong> Se você não solicitou a ativação de acesso para este CNPJ, ignore este e-mail com segurança ou avise o suporte oficial em
        <a href="mailto:{{ $supportEmail }}" style="color:#005a92;font-weight:700;text-decoration:none;">{{ $supportEmail }}</a>.
      </td>
    </tr>
  </table>
@endcomponent
