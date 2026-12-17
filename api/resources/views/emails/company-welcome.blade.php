@component('emails.partials.gio-email-shell', [
  'emailTitle' => 'Acesso Ativado — GIO Empresas',
  'emailKicker' => 'Canal Oficial Empresa ⇄ SUBFISCO',
  'emailHeading' => 'Boas-vindas ao GIO Empresas!',
  'emailIcon' => '🏢',
  'supportEmail' => $supportEmail,
])
  <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#334155;">
    Seu acesso corporativo ao portal <strong>GIO Empresas</strong> foi ativado com sucesso! Confira os dados da conta vinculada:
  </p>

  <!-- Card da Empresa -->
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;background-color:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #10b981;border-radius:12px;">
    <tr>
      <td style="padding:14px 16px;">
        <p style="margin:0 0 3px;font-size:10px;font-weight:800;letter-spacing:0.09em;text-transform:uppercase;color:#059669;">
          ✔ Acesso corporativo ativo
        </p>
        <p style="margin:0;font-size:14px;font-weight:800;color:#0f172a;">{{ $companyName }}</p>
        <p style="margin:6px 0 0;font-size:12px;font-family:Consolas,'Courier New',monospace;color:#475569;">
          <span style="background-color:#e2e8f0;color:#1e293b;padding:2px 7px;border-radius:6px;font-weight:700;">CNPJ {{ $cnpjFormatted }}</span>
        </p>
        <p style="margin:6px 0 0;font-size:12.5px;color:#475569;">
          E-mail corporativo: <strong style="color:#0f172a;">{{ $corporateEmail }}</strong>
        </p>
      </td>
    </tr>
  </table>

  <!-- Recursos disponíveis no portal -->
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;">
    <tr>
      <td width="33%" valign="top" style="padding-right:6px;">
        <div style="background-color:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;padding:12px 10px;text-align:center;">
          <div style="font-size:18px;margin-bottom:4px;">💬</div>
          <p style="margin:0;font-size:11px;font-weight:700;color:#083b66;line-height:1.35;">Atendimento direto com a SUBFISCO</p>
        </div>
      </td>
      <td width="33%" valign="top" style="padding:0 3px;">
        <div style="background-color:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;padding:12px 10px;text-align:center;">
          <div style="font-size:18px;margin-bottom:4px;">📎</div>
          <p style="margin:0;font-size:11px;font-weight:700;color:#083b66;line-height:1.35;">Protocolo e anexos de medições</p>
        </div>
      </td>
      <td width="33%" valign="top" style="padding-left:6px;">
        <div style="background-color:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;padding:12px 10px;text-align:center;">
          <div style="font-size:18px;margin-bottom:4px;">🔒</div>
          <p style="margin:0;font-size:11px;font-weight:700;color:#083b66;line-height:1.35;">Ambiente privado por CNPJ</p>
        </div>
      </td>
    </tr>
  </table>

  <p style="margin:0 0 20px;font-size:13px;line-height:1.65;color:#475569;text-align:center;">
    Você já pode entrar utilizando o CNPJ ou o e-mail corporativo acima e a senha definida na ativação.
  </p>

  <!-- Botão CTA -->
  <table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:0 auto 22px;">
    <tr>
      <td align="center" style="border-radius:12px;background-color:#f97316;box-shadow:0 4px 12px rgba(249,115,22,0.3);">
        <a href="{{ $loginUrl }}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:800;color:#ffffff;text-decoration:none;letter-spacing:0.01em;">
          Acessar o GIO Empresas &rarr;
        </a>
      </td>
    </tr>
  </table>

  <!-- Aviso de Segurança -->
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
    <tr>
      <td style="padding:12px 14px;font-size:12px;line-height:1.55;color:#64748b;">
        Precisa de ajuda ou não reconhece esta ativação? Entre em contato com o suporte oficial em
        <a href="mailto:{{ $supportEmail }}" style="color:#005a92;font-weight:700;text-decoration:none;">{{ $supportEmail }}</a>.
      </td>
    </tr>
  </table>
@endcomponent
