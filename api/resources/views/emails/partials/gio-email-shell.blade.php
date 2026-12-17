@php
  $now = now();
  $month = (int) $now->format('n');
  $day = (int) $now->format('j');
  $seasonalBanner = null;

  if (($month === 12 && $day >= 29) || ($month === 1 && $day <= 6)) {
      $seasonalBanner = ['icon' => '✨', 'text' => 'Feliz Ano Novo! Boas festas da equipe SEIOP · GIO', 'bg' => '#fef3c7', 'border' => '#f59e0b', 'color' => '#92400e'];
  } elseif ($month === 12 && $day >= 1 && $day <= 28) {
      $seasonalBanner = ['icon' => '🎄', 'text' => 'Feliz Natal & Boas Festas! — Equipe GIO · SEIOP', 'bg' => '#fef2f2', 'border' => '#dc2626', 'color' => '#991b1b'];
  } elseif ($month === 6 && $day >= 10 && $day <= 30) {
      $seasonalBanner = ['icon' => '🔥', 'text' => 'Boas Festas Juninas! — Equipe GIO · SEIOP', 'bg' => '#fff7ed', 'border' => '#ea580c', 'color' => '#9a3412'];
  } elseif ($month === 9 && $day >= 5 && $day <= 8) {
      $seasonalBanner = ['icon' => '🇧🇷', 'text' => '7 de Setembro · Independência do Brasil — SEIOP', 'bg' => '#f0fdf4', 'border' => '#16a34a', 'color' => '#166534'];
  }
@endphp
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{{ $emailTitle ?? 'GIO Empresas — SEIOP' }}</title>
</head>
<body style="margin:0;padding:0;background-color:#e8eef5;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;-webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#e8eef5;padding:28px 14px;">
    <tr>
      <td align="center">
        <!-- Container principal -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #cbd5e1;box-shadow:0 12px 32px rgba(4,29,51,0.12);">

          <!-- Faixa superior institucional bicolor -->
          <tr>
            <td style="padding:0;font-size:0;line-height:0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="72%" style="height:5px;background-color:#f97316;font-size:0;line-height:0;">&nbsp;</td>
                  <td width="28%" style="height:5px;background-color:#38bdf8;font-size:0;line-height:0;">&nbsp;</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Cabeçalho azul institucional GIO -->
          <tr>
            <td style="background-color:#062e52;background-image:linear-gradient(135deg,#03192e 0%,#083b66 55%,#005a92 100%);padding:26px 28px 24px;color:#ffffff;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td valign="middle">
                    <!-- Emblema GIO EMP em HTML puro (compatível com qualquer cliente de e-mail) -->
                    <table role="presentation" cellspacing="0" cellpadding="0" style="margin-bottom:12px;">
                      <tr>
                        <td style="background-color:rgba(255,255,255,0.12);border:1px solid rgba(125,211,252,0.35);border-radius:10px;padding:5px 11px;">
                          <span style="font-size:15px;font-weight:900;letter-spacing:0.04em;color:#ffffff;">GIO</span><span style="font-size:15px;font-weight:900;letter-spacing:0.04em;color:#fb923c;"> EMP</span>
                          <span style="font-size:10px;font-weight:700;letter-spacing:0.12em;color:#bae6fd;text-transform:uppercase;padding-left:8px;border-left:1px solid rgba(255,255,255,0.28);margin-left:8px;">SEIOP · RJ</span>
                        </td>
                      </tr>
                    </table>

                    <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#7dd3fc;">
                      {{ $emailKicker ?? 'Governo do Estado do Rio de Janeiro' }}
                    </p>
                    <h1 style="margin:6px 0 0;font-size:21px;font-weight:800;line-height:1.25;color:#ffffff;letter-spacing:-0.01em;">
                      {{ $emailHeading }}
                    </h1>
                  </td>
                  @if (!empty($emailIcon))
                    <td width="56" align="right" valign="middle">
                      <div style="width:48px;height:48px;line-height:48px;text-align:center;border-radius:14px;background-color:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.22);font-size:22px;">
                        {{ $emailIcon }}
                      </div>
                    </td>
                  @endif
                </tr>
              </table>
            </td>
          </tr>

          <!-- Faixa sazonal discreta em datas festivas -->
          @if ($seasonalBanner)
            <tr>
              <td style="background-color:{{ $seasonalBanner['bg'] }};border-bottom:1px solid {{ $seasonalBanner['border'] }}33;padding:8px 28px;text-align:center;">
                <span style="font-size:11.5px;font-weight:700;color:{{ $seasonalBanner['color'] }};">
                  {{ $seasonalBanner['icon'] }} {{ $seasonalBanner['text'] }}
                </span>
              </td>
            </tr>
          @endif

          <!-- Conteúdo principal -->
          <tr>
            <td style="padding:28px 28px 24px;">
              {!! $slot !!}
            </td>
          </tr>

          <!-- Rodapé institucional -->
          <tr>
            <td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 28px;text-align:center;">
              <p style="margin:0 0 4px;font-size:11.5px;font-weight:700;color:#334155;">
                Secretaria de Infraestrutura e Obras Públicas — SEIOP
              </p>
              <p style="margin:0;font-size:11px;line-height:1.5;color:#64748b;">
                Governo do Estado do Rio de Janeiro · Ecossistema GIO Empresas<br>
                Suporte oficial: <a href="mailto:{{ $supportEmail }}" style="color:#005a92;font-weight:600;text-decoration:none;">{{ $supportEmail }}</a>
              </p>
            </td>
          </tr>

        </table>

        <!-- Aviso discreto abaixo do card -->
        <p style="margin:14px 0 0;font-size:10.5px;color:#64748b;text-align:center;">
          Mensagem automática enviada pelo portal oficial GIO Empresas. Não compartilhe seus códigos de validação.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>
