<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Redefinição de Senha — GIO Empresas</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 8px 24px rgba(15,23,42,0.08);">
          <tr>
            <td style="height:4px;background:#f97316;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="background:linear-gradient(135deg,#041d33 0%,#083b66 55%,#005a92 100%);padding:24px 28px;color:#ffffff;">
              <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#7dd3fc;">
                SEIOP · Governo do Estado do Rio de Janeiro
              </p>
              <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;line-height:1.25;color:#ffffff;">
                GIO Empresas — Redefinição de Senha
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
                Recebemos uma solicitação de redefinição de senha no portal <strong>GIO Empresas</strong> para a conta corporativa vinculada a:
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">
                <tr>
                  <td style="padding:14px 16px;">
                    <p style="margin:0;font-size:13px;font-weight:700;color:#0f172a;">{{ $companyName }}</p>
                    <p style="margin:4px 0 0;font-size:12px;font-family:Consolas,monospace;color:#475569;">CNPJ: {{ $cnpjFormatted }}</p>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 10px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#475569;text-align:center;">
                Seu código de validação
              </p>

              <div style="margin:0 auto 20px;max-width:260px;background:#eff6ff;border:2px dashed #005a92;border-radius:14px;padding:16px 20px;text-align:center;">
                <span style="font-size:32px;font-weight:800;letter-spacing:0.22em;font-family:Consolas,'Courier New',monospace;color:#083b66;">
                  {{ $tokenSpaced }}
                </span>
              </div>

              <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#475569;text-align:center;">
                Informe este código na tela de <strong>Esqueceu sua senha</strong> do GIO Empresas para liberar a alteração da sua senha corporativa.<br>
                Este código é de uso único e expira em <strong>{{ $expiresInMinutes }} minutos</strong>.
              </p>

              <div style="border-top:1px solid #e2e8f0;padding-top:16px;font-size:12px;line-height:1.5;color:#64748b;">
                Se você não solicitou a redefinição de senha, ignore este e-mail com segurança — sua senha atual permanecerá inalterada — ou avise o suporte oficial em
                <a href="mailto:{{ $supportEmail }}" style="color:#005a92;font-weight:600;text-decoration:none;">{{ $supportEmail }}</a>.
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:14px 28px;text-align:center;font-size:11px;color:#64748b;">
              GIO Suporte ({{ $supportEmail }}) · Secretaria de Infraestrutura e Obras Públicas (SEIOP)
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
