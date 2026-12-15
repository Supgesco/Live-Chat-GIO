<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Acesso Ativado — GIO Empresas</title>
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
                GIO Empresas — Boas-vindas
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
                O acesso corporativo ao portal <strong>GIO Empresas</strong> foi ativado com sucesso para:
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">
                <tr>
                  <td style="padding:14px 16px;">
                    <p style="margin:0;font-size:13px;font-weight:700;color:#0f172a;">{{ $companyName }}</p>
                    <p style="margin:4px 0 0;font-size:12px;font-family:Consolas,monospace;color:#475569;">CNPJ: {{ $cnpjFormatted }}</p>
                    <p style="margin:4px 0 0;font-size:12px;color:#475569;">E-mail corporativo: <strong>{{ $corporateEmail }}</strong></p>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 20px;font-size:13px;line-height:1.6;color:#475569;">
                Você já pode acessar o canal oficial com a <strong>SUBFISCO</strong> utilizando o CNPJ ou o e-mail corporativo acima e a senha definida na ativação.
              </p>

              <div style="margin:0 auto 22px;text-align:center;">
                <a href="{{ $loginUrl }}" style="display:inline-block;background:#f97316;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:12px 26px;border-radius:10px;">
                  Acessar o GIO Empresas
                </a>
              </div>

              <div style="border-top:1px solid #e2e8f0;padding-top:16px;font-size:12px;line-height:1.5;color:#64748b;">
                Precisa de ajuda ou não reconhece esta ativação? Entre em contato imediatamente com o suporte oficial em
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
