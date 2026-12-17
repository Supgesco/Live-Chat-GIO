import React, { useEffect, useState } from 'react';
import { chatApi, extractApiError, saveAuthToken } from '@/api/chatApi';
import { SeasonalModeMenu } from '@/components/SeasonalModeMenu';
import { SeasonalLogoBadge } from '@/components/SeasonalSvgs';
import type { SeasonalMode, SeasonalThemeConfig } from '@/constants/seasonalThemes';
import type {
  CompanyFirstAccessTokenResponse,
  CompanyFirstAccessVerifyResponse,
  CompanyLoginResponse,
  CompanyPasswordResetTokenResponse,
  CompanyPasswordResetVerifyResponse,
} from '@/types';

interface LoginEmpresaPageProps {
  noticeMessage?: string | null;
  canReturnToPanel?: boolean;
  onReturnToPanel?: () => void;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
  seasonalMode?: SeasonalMode;
  activeSeasonalTheme?: SeasonalThemeConfig | null;
  onChangeSeasonalMode?: (next: SeasonalMode) => void;
  onAuthenticated: (result: CompanyLoginResponse) => void;
}

function formatCnpjInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  }
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

function formatIdentifierSmart(raw: string): string {
  if (/[a-zA-Z@]/.test(raw)) {
    return raw;
  }
  const digits = raw.replace(/\D/g, '');
  if (!digits) return raw;
  return formatCnpjInput(digits);
}

const RECURSOS = [
  {
    label: 'Atendimento Direto SUBFISCO',
    icon: 'bi-chat-dots-fill',
  },
  {
    label: 'Protocolo e Anexos Oficiais',
    icon: 'bi-file-earmark-check-fill',
  },
  {
    label: 'Ambiente Privado por CNPJ',
    icon: 'bi-shield-lock-fill',
  },
];

const INDICADORES = [
  'Canal Exclusivo Empresas',
  'Histórico Auditado SEIOP',
  'Sigilo Contratual',
];

const PASSWORD_POLICY_MESSAGE =
  'A senha deve conter ao menos 8 caracteres, 1 letra maiúscula, 1 letra minúscula, 1 número e 1 caractere especial (ex.: @, ., !, *).';

interface PasswordPolicyCheck {
  minLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  isValid: boolean;
}

function evaluatePasswordPolicy(pwd: string): PasswordPolicyCheck {
  const minLength = pwd.length >= 8;
  const hasUppercase = /\p{Lu}/u.test(pwd);
  const hasLowercase = /\p{Ll}/u.test(pwd);
  const hasNumber = /\d/.test(pwd);
  const hasSpecial = /[^\p{L}\p{N}\s]/u.test(pwd);

  return {
    minLength,
    hasUppercase,
    hasLowercase,
    hasNumber,
    hasSpecial,
    isValid: minLength && hasUppercase && hasLowercase && hasNumber && hasSpecial,
  };
}

/**
 * Tela de login das empresas contratadas — fiel ao padrão visual oficial do GIO
 * (`LayoutLogin`, `FundoGio`, `SecaoInformacoes`, `SecaoFormulario` e `CampoFormulario`).
 */
export const LoginEmpresaPage: React.FC<LoginEmpresaPageProps> = ({
  noticeMessage,
  canReturnToPanel = false,
  onReturnToPanel,
  darkMode = false,
  onToggleDarkMode,
  seasonalMode = 'auto',
  activeSeasonalTheme = null,
  onChangeSeasonalMode,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');

  // Campos de login
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  // Campos de primeiro acesso (fluxo em 3 etapas: Validar e-mail -> Validar token -> Criar senha)
  const [regStep, setRegStep] = useState<'request' | 'verify' | 'password'>('request');
  const [regCnpj, setRegCnpj] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regToken, setRegToken] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [tokenMeta, setTokenMeta] = useState<CompanyFirstAccessTokenResponse | null>(null);
  const [regVerifiedMeta, setRegVerifiedMeta] =
    useState<CompanyFirstAccessVerifyResponse | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Campos de Esqueceu sua senha (fluxo em 3 etapas: solicitar e-mail -> confirmar token -> alterar senha)
  const [forgotStep, setForgotStep] = useState<'request' | 'verify' | 'reset'>('request');
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotToken, setForgotToken] = useState('');
  const [forgotTokenMeta, setForgotTokenMeta] =
    useState<CompanyPasswordResetTokenResponse | null>(null);
  const [forgotVerifiedMeta, setForgotVerifiedMeta] =
    useState<CompanyPasswordResetVerifyResponse | null>(null);
  const [forgotPassword, setForgotPassword] = useState('');
  const [forgotPasswordConfirm, setForgotPasswordConfirm] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotResendCooldown, setForgotResendCooldown] = useState(0);
  const [forgotResending, setForgotResending] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [resendCooldown]);

  useEffect(() => {
    if (forgotResendCooldown <= 0) return;
    const t = window.setInterval(() => {
      setForgotResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [forgotResendCooldown]);

  const triggerShake = () => {
    setShaking(false);
    window.requestAnimationFrame(() => {
      setShaking(true);
      window.setTimeout(() => setShaking(false), 380);
    });
  };

  const handleCaps = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLock(e.getModifierState('CapsLock'));
    }
  };

  const switchMode = (next: 'login' | 'register' | 'forgot', keepSuccess = false) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    if (!keepSuccess) setSuccessMsg(null);
    if (next === 'login') {
      setRegStep('request');
      setRegToken('');
      setTokenMeta(null);
      setRegVerifiedMeta(null);
      setForgotStep('request');
      setForgotToken('');
      setForgotTokenMeta(null);
      setForgotVerifiedMeta(null);
      setForgotPassword('');
      setForgotPasswordConfirm('');
    }
    if (next === 'forgot') {
      setForgotStep('request');
      setForgotToken('');
      setForgotTokenMeta(null);
      setForgotVerifiedMeta(null);
      setForgotPassword('');
      setForgotPasswordConfirm('');
      if (identifier.trim() && !forgotIdentifier.trim()) {
        setForgotIdentifier(identifier.trim());
      }
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!identifier.trim() || !password) {
      setErrorMsg('Informe o CNPJ ou e-mail corporativo e sua senha para entrar.');
      triggerShake();
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await chatApi.companyLogin(identifier.trim(), password, remember);
      saveAuthToken(result.token, remember);
      onAuthenticated(result);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'CNPJ, e-mail ou senha inválidos.'));
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  const handleRequestTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const digits = regCnpj.replace(/\D/g, '');
    if (digits.length !== 14) {
      setErrorMsg('Informe um CNPJ válido com 14 dígitos.');
      triggerShake();
      return;
    }
    if (!regEmail.trim() || !regEmail.includes('@')) {
      setErrorMsg('Informe um endereço de e-mail corporativo válido.');
      triggerShake();
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await chatApi.companyRequestFirstAccessToken({
        cnpj: digits,
        email: regEmail.trim(),
      });
      setTokenMeta(res);
      setRegToken('');
      setRegPassword('');
      setRegPasswordConfirm('');
      setRegStep('verify');
      setResendCooldown(res.resend_cooldown_seconds ?? 60);
      setInfoMsg(
        `Código de validação enviado por ${res.sender} para ${res.delivered_to ?? res.email}.`
      );
    } catch (err) {
      setErrorMsg(
        extractApiError(err, 'Não foi possível enviar o código de validação para este e-mail.')
      );
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  const handleResendToken = async () => {
    if (resending || loading || resendCooldown > 0) return;
    const digits = regCnpj.replace(/\D/g, '');
    if (digits.length !== 14 || !regEmail.trim()) return;

    setResending(true);
    setErrorMsg(null);
    try {
      const res = await chatApi.companyRequestFirstAccessToken({
        cnpj: digits,
        email: regEmail.trim(),
      });
      setTokenMeta(res);
      setRegToken('');
      setResendCooldown(res.resend_cooldown_seconds ?? 60);
      setInfoMsg(`Novo código enviado por ${res.sender} para ${res.delivered_to ?? res.email}.`);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Não foi possível reenviar o código de validação.'));
      triggerShake();
    } finally {
      setResending(false);
    }
  };

  const regPasswordCheck = evaluatePasswordPolicy(regPassword);

  const handleVerifyFirstAccessTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const digits = regCnpj.replace(/\D/g, '');
    const tokenDigits = regToken.replace(/\D/g, '');

    if (tokenDigits.length !== 6) {
      setErrorMsg('Informe o código de validação de 6 dígitos recebido no e-mail.');
      triggerShake();
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await chatApi.companyVerifyFirstAccessToken({
        cnpj: digits,
        email: regEmail.trim(),
        token: tokenDigits,
      });
      setRegVerifiedMeta(res);
      setRegPassword('');
      setRegPasswordConfirm('');
      setRegStep('password');
      setInfoMsg('Código validado! Agora crie sua senha corporativa.');
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Código de validação inválido ou expirado.'));
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteFirstAccessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const digits = regCnpj.replace(/\D/g, '');
    const ticket = regVerifiedMeta?.activation_ticket ?? '';

    if (!ticket) {
      setErrorMsg('Sessão de validação expirada. Valide o código novamente.');
      setRegStep('verify');
      triggerShake();
      return;
    }
    if (!regPasswordCheck.isValid) {
      setErrorMsg(PASSWORD_POLICY_MESSAGE);
      triggerShake();
      return;
    }
    if (regPassword !== regPasswordConfirm) {
      setErrorMsg('A confirmação de senha não confere.');
      triggerShake();
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await chatApi.companyCompleteFirstAccess({
        cnpj: digits,
        email: regEmail.trim(),
        activation_ticket: ticket,
        password: regPassword,
        password_confirmation: regPasswordConfirm,
      });
      saveAuthToken(result.token, true);
      onAuthenticated(result);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Não foi possível criar a senha e ativar o acesso.'));
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  const forgotPasswordCheck = evaluatePasswordPolicy(forgotPassword);

  const handleRequestForgotTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const rawId = forgotIdentifier.trim();
    if (!rawId) {
      setErrorMsg('Informe o CNPJ ou e-mail corporativo já cadastrado.');
      triggerShake();
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await chatApi.companyRequestPasswordResetToken({ identifier: rawId });
      setForgotTokenMeta(res);
      setForgotVerifiedMeta(null);
      setForgotToken('');
      setForgotPassword('');
      setForgotPasswordConfirm('');
      setForgotStep('verify');
      setForgotResendCooldown(res.resend_cooldown_seconds ?? 60);
      setInfoMsg(`Código enviado por ${res.sender} para ${res.email_masked}.`);
    } catch (err) {
      setErrorMsg(
        extractApiError(err, 'Não foi possível enviar o código de validação para esta conta.')
      );
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  const handleResendForgotToken = async () => {
    if (forgotResending || loading || forgotResendCooldown > 0) return;
    const rawId = forgotIdentifier.trim();
    if (!rawId) return;

    setForgotResending(true);
    setErrorMsg(null);
    try {
      const res = await chatApi.companyRequestPasswordResetToken({ identifier: rawId });
      setForgotTokenMeta(res);
      setForgotToken('');
      setForgotResendCooldown(res.resend_cooldown_seconds ?? 60);
      setInfoMsg(`Novo código enviado por ${res.sender} para ${res.email_masked}.`);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Não foi possível reenviar o código de validação.'));
      triggerShake();
    } finally {
      setForgotResending(false);
    }
  };

  const handleVerifyForgotTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const tokenDigits = forgotToken.replace(/\D/g, '');
    if (tokenDigits.length !== 6) {
      setErrorMsg('Informe o código de validação de 6 dígitos recebido no e-mail corporativo.');
      triggerShake();
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await chatApi.companyVerifyPasswordResetToken({
        identifier: forgotIdentifier.trim(),
        token: tokenDigits,
      });
      setForgotVerifiedMeta(res);
      setForgotPassword('');
      setForgotPasswordConfirm('');
      setForgotStep('reset');
      setInfoMsg(null);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Código de validação inválido ou expirado.'));
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!forgotVerifiedMeta?.reset_ticket) {
      setErrorMsg('Confirme o código de validação antes de alterar a senha.');
      setForgotStep('request');
      triggerShake();
      return;
    }

    if (!forgotPasswordCheck.isValid) {
      setErrorMsg(PASSWORD_POLICY_MESSAGE);
      triggerShake();
      return;
    }

    if (forgotPassword !== forgotPasswordConfirm) {
      setErrorMsg('A confirmação de senha não confere.');
      triggerShake();
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await chatApi.companyResetPassword({
        reset_ticket: forgotVerifiedMeta.reset_ticket,
        password: forgotPassword,
        password_confirmation: forgotPasswordConfirm,
      });
      setIdentifier(forgotIdentifier.trim());
      setPassword('');
      setSuccessMsg(
        res.message || 'Senha alterada com sucesso! Utilize sua nova senha para entrar.'
      );
      switchMode('login', true);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Não foi possível alterar a senha. Tente novamente.'));
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden text-white">
      {/* Fundo institucional oficial do GIO (FundoGio com grid técnico real) */}
      <div
        aria-hidden="true"
        className="gio-login-bg pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="gio-login-grid absolute inset-0" />
        <div className="gio-login-glow absolute inset-0 z-[1]" />
        <div className="absolute left-[-120px] top-[-220px] z-[1] h-[600px] w-[600px] rounded-full border border-dashed border-white/12" />
        <div className="absolute bottom-[-120px] right-[4%] z-[1] h-[420px] w-[420px] rotate-45 border border-dashed border-white/12" />
      </div>

      {/* Camada de conteúdo */}
      <div className="relative z-10 flex min-h-dvh flex-col">
        {/* Header oficial do LayoutLogin GIO */}
        <header className="w-full bg-transparent">
          <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 px-5 py-4 sm:px-8">
            <img
              src="/assets/govlogo.png"
              alt="Governo do Estado do Rio de Janeiro"
              className="h-9 w-auto object-contain sm:h-10"
            />

            <div className="flex items-center gap-2">
              {onChangeSeasonalMode && (
                <SeasonalModeMenu
                  mode={seasonalMode}
                  activeTheme={activeSeasonalTheme}
                  onChangeMode={onChangeSeasonalMode}
                  variant="login"
                  canPreviewThemes={false}
                />
              )}

              {onToggleDarkMode && (
                <button
                  type="button"
                  onClick={onToggleDarkMode}
                  title={darkMode ? 'Alternar para modo claro' : 'Alternar para modo escuro'}
                  aria-label={darkMode ? 'Alternar para modo claro' : 'Alternar para modo escuro'}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 backdrop-blur-sm transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 cursor-pointer"
                >
                  <i className={`bi ${darkMode ? 'bi-sun-fill text-amber-300' : 'bi-moon-stars-fill text-sky-200'} text-sm`} />
                </button>
              )}

              {canReturnToPanel && onReturnToPanel && (
                <button
                  type="button"
                  onClick={onReturnToPanel}
                  className="group inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-white/10 px-4 text-xs font-semibold text-white ring-1 ring-white/20 backdrop-blur-sm transition-all hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 cursor-pointer sm:text-sm"
                >
                  <i
                    className="bi bi-arrow-left text-sm leading-none transition-transform group-hover:-translate-x-0.5"
                    aria-hidden="true"
                  />
                  <span>Voltar ao Painel</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main: layout dividido oficial do GIO */}
        <main className="flex flex-1 flex-col items-center justify-center py-4 sm:py-6">
          <div className="w-full max-w-[1320px] px-4 sm:px-8">
            <div className="flex flex-col items-center justify-center gap-10 lg:flex-row lg:items-center lg:justify-between lg:gap-14 xl:gap-20">
              {/* Coluna esquerda — SecaoInformacoes padrão GIO */}
              <section className="flex w-full flex-col items-center justify-center lg:max-w-[560px] lg:items-start">
                <div className="inline-flex w-fit items-center gap-2 rounded-full border border-sgo-sky/35 bg-sgo-sky/15 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-sky-300 sm:text-xs">
                  SEIOP • Governo do Estado do Rio de Janeiro
                </div>

                <h1 className="mt-5 max-w-2xl text-center text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-left">
                  Canal de Atendimento para{' '}
                  <span className="text-sgo-sky">Empresas Contratadas</span>
                </h1>

                <p className="mt-4 max-w-xl text-center text-sm leading-7 text-slate-200/90 sm:text-base lg:text-left lg:text-[17px]">
                  Plataforma oficial e privada para comunicação direta com a SUBFISCO, envio de
                  medições, documentos técnicos e acompanhamento de encaminhamentos dos seus
                  contratos.
                </p>

                {/* Recursos (ItemRecurso padrão GIO) */}
                <div className="mt-7 flex flex-wrap justify-center gap-2.5 sm:gap-3 lg:justify-start">
                  {RECURSOS.map((item) => (
                    <div
                      key={item.label}
                      className="inline-flex items-center gap-2 rounded-[10px] border border-white/15 bg-white/[0.07] px-3.5 py-2 text-xs font-medium text-[#E9EDF1] backdrop-blur-xs sm:text-[13px]"
                    >
                      <span className="text-amber-400">
                        <i className={`bi ${item.icon}`} aria-hidden="true" />
                      </span>
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>

                {/* Indicadores (ItemIndicador padrão GIO) */}
                <div className="mt-9 flex flex-wrap justify-center gap-x-7 gap-y-3.5 sm:gap-x-8 lg:justify-start">
                  {INDICADORES.map((label) => (
                    <div key={label} className="border-l-2 border-orange-500 pl-3.5">
                      <p className="text-xs font-medium text-white/95 sm:text-sm">{label}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Coluna direita — SecaoFormulario padrão GIO */}
              <section
                className={`relative w-full max-w-[430px] shrink-0 overflow-hidden rounded-2xl border border-slate-200/60 bg-white p-6 text-gray-900 shadow-2xl shadow-slate-950/35 transition-colors dark:border-slate-700/80 dark:bg-gray-900/95 dark:text-slate-100 sm:p-8 ${
                  shaking ? 'animate-tremidinha' : 'animate-[surgir_0.35s_ease-out_both]'
                }`}
              >
                {/* Faixa superior laranja assinatura GIO */}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[4px] bg-orange-500"
                />

                {/* Logo GIO EMP centralizada */}
                <div className="mb-5 mt-1 flex items-end justify-center gap-1.5">
                  <div className="relative inline-flex shrink-0">
                    <img
                      src="/assets/LogoGioEmpresas.svg?v=3"
                      alt="GIO Empresas"
                      className="block h-11 w-auto object-contain dark:hidden sm:h-12"
                    />
                    <img
                      src="/assets/LogoGioEmpresasBranca.svg?v=3"
                      alt="GIO Empresas"
                      className="hidden h-11 w-auto object-contain dark:block sm:h-12"
                    />
                    {activeSeasonalTheme && (
                      <SeasonalLogoBadge themeId={activeSeasonalTheme.id} size={26} />
                    )}
                  </div>
                  <span
                    aria-hidden="true"
                    className="relative select-none text-[1.75rem] font-extrabold leading-none tracking-[0.02em] text-[#0b3d91] dark:text-white sm:text-[1.86rem]"
                  >
                    EMP
                    <span className="absolute left-0 top-[46.5%] h-[3.5px] w-[0.84rem] bg-[#f59e0b] dark:bg-white sm:w-[0.89rem]" />
                  </span>
                </div>

                {/* Título do Card */}
                <div className="mb-5 text-center">
                  <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                    {mode === 'login'
                      ? 'Acesse sua conta'
                      : mode === 'register'
                        ? 'Primeiro acesso'
                        : forgotStep === 'reset'
                          ? 'Alterar senha'
                          : 'Recuperar senha'}
                  </h2>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                    {mode === 'login'
                      ? 'Entre com o CNPJ ou e-mail corporativo da empresa'
                      : mode === 'register'
                        ? regStep === 'request'
                          ? 'Valide seu CNPJ e receba um código de verificação por e-mail'
                          : 'Digite o código enviado pelo GIO Suporte e defina sua senha'
                        : forgotStep === 'request'
                          ? 'Enviaremos um e-mail de validação e token para o e-mail corporativo cadastrado'
                          : forgotStep === 'verify'
                            ? 'Confirme o código de 6 dígitos enviado pelo GIO Suporte'
                            : 'Código confirmado! Defina agora sua nova senha corporativa'}
                  </p>
                </div>

                {successMsg && !errorMsg && (
                  <div
                    role="status"
                    className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
                  >
                    <i className="bi bi-check-circle-fill mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{successMsg}</span>
                  </div>
                )}

                {noticeMessage && !errorMsg && !successMsg && (
                  <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                    <i className="bi bi-info-circle-fill mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>{noticeMessage}</span>
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    <i className="bi bi-exclamation-octagon-fill mt-0.5 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {mode === 'login' ? (
                  <form className="space-y-4" onSubmit={handleLoginSubmit} noValidate>
                    {/* Campo CNPJ ou E-mail (padrão CampoFormulario GIO) */}
                    <div className="group flex flex-col gap-1.5">
                      <div className="flex items-center gap-1.5 px-0.5">
                        <label
                          htmlFor="empresa-login-identifier"
                          className="text-xs font-semibold tracking-tight text-slate-600 transition-colors group-focus-within:text-slate-800 dark:text-slate-300 dark:group-focus-within:text-white sm:text-[13px]"
                        >
                          CNPJ ou E-mail corporativo
                        </label>
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-orange-500/80"
                          aria-hidden="true"
                        />
                      </div>
                      <input
                        id="empresa-login-identifier"
                        type="text"
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => {
                          setIdentifier(formatIdentifierSmart(e.target.value));
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder="Digite seu CNPJ ou e-mail"
                        disabled={loading}
                        className="gio-input"
                      />
                    </div>

                    {/* Campo Senha (padrão CampoFormulario GIO) */}
                    <div className="group flex flex-col gap-1.5">
                      <div className="flex items-center gap-1.5 px-0.5">
                        <label
                          htmlFor="empresa-login-password"
                          className="text-xs font-semibold tracking-tight text-slate-600 transition-colors group-focus-within:text-slate-800 dark:text-slate-300 dark:group-focus-within:text-white sm:text-[13px]"
                        >
                          Senha
                        </label>
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-orange-500/80"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="relative">
                        <input
                          id="empresa-login-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (errorMsg) setErrorMsg(null);
                          }}
                          onKeyDown={handleCaps}
                          onKeyUp={handleCaps}
                          onBlur={() => setCapsLock(false)}
                          placeholder="Digite sua senha"
                          disabled={loading}
                          className="gio-input pr-11"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                          disabled={loading}
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-orange-500 dark:text-slate-400 dark:hover:text-orange-400 cursor-pointer"
                        >
                          <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'} text-base`} />
                        </button>
                      </div>
                      {capsLock && (
                        <p className="px-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                          <i className="bi bi-capslock-fill mr-1" />
                          Caps Lock está ativado
                        </p>
                      )}
                    </div>

                    {/* Manter conectado */}
                    <label className="flex items-center gap-2 px-0.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 accent-orange-500"
                      />
                      <span>Manter minha empresa conectada</span>
                    </label>

                    {/* Botão Entrar (laranja padrão GIO) */}
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-orange-500/20 transition hover:bg-orange-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                    >
                      {loading ? (
                        <>
                          <i className="bi bi-arrow-repeat animate-spin" />
                          <span>Entrando…</span>
                        </>
                      ) : (
                        <span>Entrar</span>
                      )}
                    </button>

                    {/* Separador oficial GIO */}
                    <div className="flex items-center gap-3 py-0.5">
                      <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                      <span className="text-xs text-slate-400 dark:text-slate-500">ou</span>
                      <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                    </div>

                    {/* Primeiro acesso + Esqueci senha */}
                    <div className="space-y-3 text-center">
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#005a92]/25 bg-sky-50/75 px-4 py-2.5 text-xs font-bold text-[#005a92] transition hover:bg-sky-100/80 dark:border-sky-500/30 dark:bg-sky-950/40 dark:text-sky-300 dark:hover:bg-sky-950/70 cursor-pointer"
                      >
                        <i className="bi bi-building-add text-sm" />
                        <span>Primeiro acesso? Ativar acesso da empresa</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-xs font-semibold text-blue-600 transition hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                      >
                        Esqueceu sua senha?
                      </button>
                    </div>
                  </form>
                ) : mode === 'register' ? (
                  <div className="space-y-3.5">
                    {/* Indicador das 3 etapas: 1. Validar e-mail -> 2. Validar token -> 3. Criar senha */}
                    <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/80 p-1.5 text-[10.5px] font-bold dark:border-slate-800 dark:bg-slate-800/60">
                      <div
                        className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 transition ${
                          regStep === 'request'
                            ? 'bg-white text-[#005a92] shadow-2xs dark:bg-gray-900 dark:text-sky-300'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        <i
                          className={`bi ${
                            regStep === 'request' ? 'bi-1-circle-fill' : 'bi-check-circle-fill'
                          }`}
                        />
                        <span className="truncate">Validar e-mail</span>
                      </div>
                      <div
                        className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 transition ${
                          regStep === 'verify'
                            ? 'bg-white text-[#005a92] shadow-2xs dark:bg-gray-900 dark:text-sky-300'
                            : regStep === 'password'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        <i
                          className={`bi ${
                            regStep === 'password' ? 'bi-check-circle-fill' : 'bi-2-circle-fill'
                          }`}
                        />
                        <span className="truncate">Validar token</span>
                      </div>
                      <div
                        className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 transition ${
                          regStep === 'password'
                            ? 'bg-white text-[#005a92] shadow-2xs dark:bg-gray-900 dark:text-sky-300'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        <i className="bi bi-3-circle-fill" />
                        <span className="truncate">Criar senha</span>
                      </div>
                    </div>

                    {regStep === 'request' ? (
                      <form
                        className="space-y-3.5 animate-troca-setor"
                        onSubmit={handleRequestTokenSubmit}
                        noValidate
                      >
                        {/* CNPJ */}
                        <div className="group flex flex-col gap-1">
                          <div className="flex items-center gap-1.5 px-0.5">
                            <label
                              htmlFor="empresa-reg-cnpj"
                              className="text-xs font-semibold tracking-tight text-slate-600 dark:text-slate-300"
                            >
                              CNPJ da Empresa
                            </label>
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-orange-500/80"
                              aria-hidden="true"
                            />
                          </div>
                          <input
                            id="empresa-reg-cnpj"
                            type="text"
                            inputMode="numeric"
                            value={regCnpj}
                            onChange={(e) => {
                              setRegCnpj(formatCnpjInput(e.target.value));
                              if (errorMsg) setErrorMsg(null);
                            }}
                            placeholder="00.000.000/0001-00"
                            disabled={loading}
                            className="gio-input font-mono"
                          />
                        </div>

                        {/* E-mail corporativo */}
                        <div className="group flex flex-col gap-1">
                          <div className="flex items-center gap-1.5 px-0.5">
                            <label
                              htmlFor="empresa-reg-email"
                              className="text-xs font-semibold tracking-tight text-slate-600 dark:text-slate-300"
                            >
                              E-mail corporativo
                            </label>
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-orange-500/80"
                              aria-hidden="true"
                            />
                          </div>
                          <input
                            id="empresa-reg-email"
                            type="email"
                            autoComplete="email"
                            value={regEmail}
                            onChange={(e) => {
                              setRegEmail(e.target.value);
                              if (errorMsg) setErrorMsg(null);
                            }}
                            placeholder="contato@empresa.com.br"
                            disabled={loading}
                            className="gio-input"
                          />
                        </div>

                        <div className="flex items-start gap-2.5 rounded-xl border border-sky-200/80 bg-sky-50/75 px-3 py-2.5 text-[11.5px] leading-relaxed text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/35 dark:text-sky-200">
                          <i className="bi bi-envelope-check-fill mt-0.5 shrink-0 text-[#005a92] dark:text-sky-400" />
                          <span>
                            Enviaremos um <strong>código de validação de 6 dígitos</strong> a partir
                            de{' '}
                            <strong className="font-mono text-[11px]">
                              giosuporte@obras.rj.gov.br
                            </strong>{' '}
                            para confirmar o e-mail antes da criação da senha.
                          </span>
                        </div>

                        <button
                          type="submit"
                          disabled={loading}
                          className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-orange-500/20 transition hover:bg-orange-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                        >
                          {loading ? (
                            <>
                              <i className="bi bi-arrow-repeat animate-spin" />
                              <span>Enviando código…</span>
                            </>
                          ) : (
                            <>
                              <i className="bi bi-send-check-fill text-xs" />
                              <span>Enviar código de validação</span>
                            </>
                          )}
                        </button>

                        <div className="pt-1 text-center">
                          <button
                            type="button"
                            onClick={() => switchMode('login')}
                            className="text-xs font-semibold text-blue-600 transition hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                          >
                            Já possui cadastro? Voltar para o login
                          </button>
                        </div>
                      </form>
                    ) : regStep === 'verify' ? (
                      <form
                        className="space-y-3.5 animate-troca-setor"
                        onSubmit={handleVerifyFirstAccessTokenSubmit}
                        noValidate
                      >
                        {/* Resumo da empresa validada + e-mail remetente giosuporte@obras.rj.gov.br */}
                        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/75 p-3 text-[11.5px] text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                                {tokenMeta?.empresa.nome_empresa}
                              </p>
                              <p className="font-mono text-[10.5px] text-emerald-800 dark:text-emerald-300">
                                CNPJ: {tokenMeta?.empresa.cnpj ?? regCnpj}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setRegStep('request');
                                setRegVerifiedMeta(null);
                                setErrorMsg(null);
                                setInfoMsg(null);
                              }}
                              className="shrink-0 text-[10.5px] font-bold text-[#005a92] hover:underline dark:text-sky-300 cursor-pointer"
                            >
                              Alterar
                            </button>
                          </div>
                          <p className="mt-1.5 leading-snug text-emerald-900/90 dark:text-emerald-200/90">
                            {infoMsg ||
                              `Código enviado por ${
                                tokenMeta?.sender ?? 'giosuporte@obras.rj.gov.br'
                              } para ${tokenMeta?.delivered_to ?? tokenMeta?.email ?? regEmail}.`}{' '}
                            <span className="font-semibold">
                              (Validade: {tokenMeta?.expires_in_minutes ?? 15} min)
                            </span>
                          </p>
                        </div>

                        {/* Aviso exclusivo de homologação quando MAIL_MAILER=log (nunca exibido com Zimbra/SMTP/produção) */}
                        {tokenMeta?.dev_token && (
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                            <div className="min-w-0">
                              <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                                Homologação (e-mail em log local)
                              </span>
                              <span>
                                Código gerado:{' '}
                                <strong className="font-mono text-xs tracking-wider">
                                  {tokenMeta.dev_token}
                                </strong>
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setRegToken(tokenMeta.dev_token ?? '');
                                if (errorMsg) setErrorMsg(null);
                              }}
                              className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 text-[10.5px] font-bold text-white transition hover:bg-amber-700 cursor-pointer"
                            >
                              Preencher
                            </button>
                          </div>
                        )}

                        {/* Código de 6 dígitos */}
                        <div className="group flex flex-col gap-1">
                          <div className="flex items-center justify-between px-0.5">
                            <div className="flex items-center gap-1.5">
                              <label
                                htmlFor="empresa-reg-token"
                                className="text-xs font-semibold tracking-tight text-slate-600 dark:text-slate-300"
                              >
                                Código de validação (6 dígitos)
                              </label>
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-orange-500/80"
                                aria-hidden="true"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={resendCooldown > 0 || resending || loading}
                              onClick={() => void handleResendToken()}
                              className="text-[11px] font-semibold text-[#005a92] transition hover:underline disabled:cursor-not-allowed disabled:opacity-50 dark:text-sky-400 cursor-pointer"
                            >
                              {resending
                                ? 'Reenviando…'
                                : resendCooldown > 0
                                  ? `Reenviar em ${resendCooldown}s`
                                  : 'Reenviar código'}
                            </button>
                          </div>
                          <input
                            id="empresa-reg-token"
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            value={regToken}
                            onChange={(e) => {
                              setRegToken(e.target.value.replace(/\D/g, '').slice(0, 6));
                              if (errorMsg) setErrorMsg(null);
                            }}
                            placeholder="000000"
                            disabled={loading}
                            className="gio-input text-center font-mono text-base font-extrabold tracking-[0.38em]"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={loading}
                          className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-orange-500/20 transition hover:bg-orange-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                        >
                          {loading ? (
                            <>
                              <i className="bi bi-arrow-repeat animate-spin" />
                              <span>Validando token…</span>
                            </>
                          ) : (
                            <>
                              <i className="bi bi-shield-check text-sm" />
                              <span>Validar token</span>
                            </>
                          )}
                        </button>

                        <div className="pt-1 text-center">
                          <button
                            type="button"
                            onClick={() => switchMode('login')}
                            className="text-xs font-semibold text-blue-600 transition hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                          >
                            Voltar para o login
                          </button>
                        </div>
                      </form>
                    ) : (
                      <form
                        className="space-y-3.5 animate-troca-setor"
                        onSubmit={handleCompleteFirstAccessSubmit}
                        noValidate
                      >
                        {/* Confirmação do token validado */}
                        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/75 p-3 text-[11.5px] text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200">
                          <i className="bi bi-patch-check-fill mt-0.5 shrink-0 text-sm text-emerald-600 dark:text-emerald-400" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                              {regVerifiedMeta?.empresa.nome_empresa ?? tokenMeta?.empresa.nome_empresa}
                            </p>
                            <p className="font-mono text-[10.5px] text-emerald-800 dark:text-emerald-300">
                              CNPJ: {regVerifiedMeta?.empresa.cnpj ?? regCnpj}
                            </p>
                            <p className="mt-1 leading-snug text-emerald-900/90 dark:text-emerald-200/90">
                              Token validado com sucesso! Defina agora sua senha corporativa de acesso.
                            </p>
                          </div>
                        </div>

                        {/* Criar senha + Confirmar */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="group flex flex-col gap-1">
                            <div className="flex items-center gap-1.5 px-0.5">
                              <label
                                htmlFor="empresa-reg-password"
                                className="text-xs font-semibold tracking-tight text-slate-600 dark:text-slate-300"
                              >
                                Criar senha
                              </label>
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-orange-500/80"
                                aria-hidden="true"
                              />
                            </div>
                            <div className="relative">
                              <input
                                id="empresa-reg-password"
                                type={showRegPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                value={regPassword}
                                onChange={(e) => {
                                  setRegPassword(e.target.value);
                                  if (errorMsg) setErrorMsg(null);
                                }}
                                placeholder="Mín. 8 caracteres"
                                disabled={loading}
                                className="gio-input pr-10"
                              />
                              <button
                                type="button"
                                onClick={() => setShowRegPassword((v) => !v)}
                                aria-label={showRegPassword ? 'Ocultar senha' : 'Mostrar senha'}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-orange-500 cursor-pointer"
                              >
                                <i
                                  className={`bi ${showRegPassword ? 'bi-eye-slash' : 'bi-eye'}`}
                                />
                              </button>
                            </div>
                          </div>

                          <div className="group flex flex-col gap-1">
                            <div className="flex items-center gap-1.5 px-0.5">
                              <label
                                htmlFor="empresa-reg-password-confirm"
                                className="text-xs font-semibold tracking-tight text-slate-600 dark:text-slate-300"
                              >
                                Confirmar senha
                              </label>
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-orange-500/80"
                                aria-hidden="true"
                              />
                            </div>
                            <input
                              id="empresa-reg-password-confirm"
                              type={showRegPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              value={regPasswordConfirm}
                              onChange={(e) => {
                                setRegPasswordConfirm(e.target.value);
                                if (errorMsg) setErrorMsg(null);
                              }}
                              placeholder="Repita a senha"
                              disabled={loading}
                              className="gio-input"
                            />
                          </div>
                        </div>

                        {/* Requisitos obrigatórios da senha */}
                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-800/50">
                          <p className="mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Requisitos da senha
                          </p>
                          <ul className="grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-2">
                            {(
                              [
                                { ok: regPasswordCheck.minLength, label: 'Mín. 8 caracteres', full: false },
                                { ok: regPasswordCheck.hasUppercase, label: '1 letra maiúscula', full: false },
                                { ok: regPasswordCheck.hasLowercase, label: '1 letra minúscula', full: false },
                                { ok: regPasswordCheck.hasNumber, label: '1 número', full: false },
                                {
                                  ok: regPasswordCheck.hasSpecial,
                                  label: '1 caractere especial',
                                  full: true,
                                },
                              ] as const
                            ).map((rule) => (
                              <li
                                key={rule.label}
                                className={`flex items-center gap-1.5 font-medium transition-colors ${
                                  rule.full ? 'sm:col-span-2' : ''
                                } ${
                                  rule.ok
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                <i
                                  className={`bi ${
                                    rule.ok
                                      ? 'bi-check-circle-fill text-emerald-600 dark:text-emerald-400'
                                      : 'bi-circle text-slate-300 dark:text-slate-600'
                                  } text-[11px]`}
                                  aria-hidden="true"
                                />
                                <span>{rule.label}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <button
                          type="submit"
                          disabled={loading}
                          className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-orange-500/20 transition hover:bg-orange-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                        >
                          {loading ? (
                            <>
                              <i className="bi bi-arrow-repeat animate-spin" />
                              <span>Ativando acesso…</span>
                            </>
                          ) : (
                            <>
                              <i className="bi bi-key-fill text-sm" />
                              <span>Criar senha e entrar</span>
                            </>
                          )}
                        </button>

                        <div className="pt-1 text-center">
                          <button
                            type="button"
                            onClick={() => switchMode('login')}
                            className="text-xs font-semibold text-blue-600 transition hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                          >
                            Voltar para o login
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {/* Indicador das 3 etapas: 1. E-mail -> 2. Token -> 3. Alterar senha */}
                    <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/80 p-1.5 text-[10.5px] font-bold dark:border-slate-800 dark:bg-slate-800/60">
                      <div
                        className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 transition ${
                          forgotStep === 'request'
                            ? 'bg-white text-[#005a92] shadow-2xs dark:bg-gray-900 dark:text-sky-300'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        <i
                          className={`bi ${
                            forgotStep !== 'request' ? 'bi-check-circle-fill' : 'bi-1-circle-fill'
                          }`}
                        />
                        <span className="truncate">E-mail</span>
                      </div>
                      <div
                        className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 transition ${
                          forgotStep === 'verify'
                            ? 'bg-white text-[#005a92] shadow-2xs dark:bg-gray-900 dark:text-sky-300'
                            : forgotStep === 'reset'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        <i
                          className={`bi ${
                            forgotStep === 'reset' ? 'bi-check-circle-fill' : 'bi-2-circle-fill'
                          }`}
                        />
                        <span className="truncate">Token</span>
                      </div>
                      <div
                        className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 transition ${
                          forgotStep === 'reset'
                            ? 'bg-white text-[#005a92] shadow-2xs dark:bg-gray-900 dark:text-sky-300'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        <i className="bi bi-3-circle-fill" />
                        <span className="truncate">Nova senha</span>
                      </div>
                    </div>

                    {forgotStep === 'request' ? (
                      <form
                        className="space-y-3.5 animate-troca-setor"
                        onSubmit={handleRequestForgotTokenSubmit}
                        noValidate
                      >
                        <div className="group flex flex-col gap-1">
                          <div className="flex items-center gap-1.5 px-0.5">
                            <label
                              htmlFor="empresa-forgot-identifier"
                              className="text-xs font-semibold tracking-tight text-slate-600 dark:text-slate-300"
                            >
                              CNPJ ou E-mail corporativo cadastrado
                            </label>
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-orange-500/80"
                              aria-hidden="true"
                            />
                          </div>
                          <input
                            id="empresa-forgot-identifier"
                            type="text"
                            autoComplete="username"
                            value={forgotIdentifier}
                            onChange={(e) => {
                              setForgotIdentifier(formatIdentifierSmart(e.target.value));
                              if (errorMsg) setErrorMsg(null);
                            }}
                            placeholder="Digite seu CNPJ ou e-mail"
                            disabled={loading}
                            className="gio-input"
                          />
                        </div>

                        <div className="flex items-start gap-2.5 rounded-xl border border-sky-200/80 bg-sky-50/75 px-3 py-2.5 text-[11.5px] leading-relaxed text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/35 dark:text-sky-200">
                          <i className="bi bi-envelope-check-fill mt-0.5 shrink-0 text-[#005a92] dark:text-sky-400" />
                          <span>
                            Enviaremos um <strong>código de validação de 6 dígitos</strong> por{' '}
                            <strong className="font-mono text-[11px]">
                              giosuporte@obras.rj.gov.br
                            </strong>{' '}
                            para o e-mail corporativo já cadastrado na conta.
                          </span>
                        </div>

                        <button
                          type="submit"
                          disabled={loading}
                          className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-orange-500/20 transition hover:bg-orange-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                        >
                          {loading ? (
                            <>
                              <i className="bi bi-arrow-repeat animate-spin" />
                              <span>Enviando código…</span>
                            </>
                          ) : (
                            <>
                              <i className="bi bi-send-check-fill text-xs" />
                              <span>Enviar código de validação</span>
                            </>
                          )}
                        </button>

                        <div className="pt-1 text-center">
                          <button
                            type="button"
                            onClick={() => switchMode('login')}
                            className="text-xs font-semibold text-blue-600 transition hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                          >
                            Voltar para o login
                          </button>
                        </div>
                      </form>
                    ) : forgotStep === 'verify' ? (
                      <form
                        className="space-y-3.5 animate-troca-setor"
                        onSubmit={handleVerifyForgotTokenSubmit}
                        noValidate
                      >
                        {/* Resumo da empresa + confirmação de envio */}
                        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/75 p-3 text-[11.5px] text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                                {forgotTokenMeta?.empresa.nome_empresa}
                              </p>
                              <p className="font-mono text-[10.5px] text-emerald-800 dark:text-emerald-300">
                                CNPJ: {forgotTokenMeta?.empresa.cnpj}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setForgotStep('request');
                                setErrorMsg(null);
                                setInfoMsg(null);
                              }}
                              className="shrink-0 text-[10.5px] font-bold text-[#005a92] hover:underline dark:text-sky-300 cursor-pointer"
                            >
                              Alterar
                            </button>
                          </div>
                          <p className="mt-1.5 leading-snug text-emerald-900/90 dark:text-emerald-200/90">
                            {infoMsg ||
                              `Código enviado por ${
                                forgotTokenMeta?.sender ?? 'giosuporte@obras.rj.gov.br'
                              } para ${forgotTokenMeta?.email_masked ?? ''}.`}{' '}
                            <span className="font-semibold">
                              (Validade: {forgotTokenMeta?.expires_in_minutes ?? 15} min)
                            </span>
                          </p>
                        </div>

                        {/* Auxílio exclusivo de homologação quando MAIL_MAILER=log */}
                        {forgotTokenMeta?.dev_token && (
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                            <div className="min-w-0">
                              <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                                Homologação (e-mail em log local)
                              </span>
                              <span>
                                Código gerado:{' '}
                                <strong className="font-mono text-xs tracking-wider">
                                  {forgotTokenMeta.dev_token}
                                </strong>
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setForgotToken(forgotTokenMeta.dev_token ?? '');
                                if (errorMsg) setErrorMsg(null);
                              }}
                              className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 text-[10.5px] font-bold text-white transition hover:bg-amber-700 cursor-pointer"
                            >
                              Preencher
                            </button>
                          </div>
                        )}

                        {/* Código de 6 dígitos */}
                        <div className="group flex flex-col gap-1">
                          <div className="flex items-center justify-between px-0.5">
                            <div className="flex items-center gap-1.5">
                              <label
                                htmlFor="empresa-forgot-token"
                                className="text-xs font-semibold tracking-tight text-slate-600 dark:text-slate-300"
                              >
                                Código de validação (6 dígitos)
                              </label>
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-orange-500/80"
                                aria-hidden="true"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={forgotResendCooldown > 0 || forgotResending || loading}
                              onClick={() => void handleResendForgotToken()}
                              className="text-[11px] font-semibold text-[#005a92] transition hover:underline disabled:cursor-not-allowed disabled:opacity-50 dark:text-sky-400 cursor-pointer"
                            >
                              {forgotResending
                                ? 'Reenviando…'
                                : forgotResendCooldown > 0
                                  ? `Reenviar em ${forgotResendCooldown}s`
                                  : 'Reenviar código'}
                            </button>
                          </div>
                          <input
                            id="empresa-forgot-token"
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            value={forgotToken}
                            onChange={(e) => {
                              setForgotToken(e.target.value.replace(/\D/g, '').slice(0, 6));
                              if (errorMsg) setErrorMsg(null);
                            }}
                            placeholder="000000"
                            disabled={loading}
                            className="gio-input text-center font-mono text-base font-extrabold tracking-[0.38em]"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={loading}
                          className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-orange-500/20 transition hover:bg-orange-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                        >
                          {loading ? (
                            <>
                              <i className="bi bi-arrow-repeat animate-spin" />
                              <span>Confirmando código…</span>
                            </>
                          ) : (
                            <>
                              <i className="bi bi-shield-check text-sm" />
                              <span>Confirmar código</span>
                            </>
                          )}
                        </button>

                        <div className="pt-1 text-center">
                          <button
                            type="button"
                            onClick={() => switchMode('login')}
                            className="text-xs font-semibold text-blue-600 transition hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                          >
                            Voltar para o login
                          </button>
                        </div>
                      </form>
                    ) : (
                      <form
                        className="space-y-3.5 animate-troca-setor"
                        onSubmit={handleResetPasswordSubmit}
                        noValidate
                      >
                        {/* Confirmação do token validado antes de alterar a senha */}
                        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/75 p-3 text-[11.5px] text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200">
                          <i className="bi bi-patch-check-fill mt-0.5 shrink-0 text-sm text-emerald-600 dark:text-emerald-400" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                              {forgotVerifiedMeta?.empresa.nome_empresa}
                            </p>
                            <p className="font-mono text-[10.5px] text-emerald-800 dark:text-emerald-300">
                              CNPJ: {forgotVerifiedMeta?.empresa.cnpj} ·{' '}
                              {forgotVerifiedMeta?.email_masked}
                            </p>
                            <p className="mt-1 text-[11px] leading-snug text-emerald-900/90 dark:text-emerald-200/90">
                              Token validado! Defina a nova senha de acesso abaixo.
                            </p>
                          </div>
                        </div>

                        {/* Nova senha + Confirmar nova senha */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="group flex flex-col gap-1">
                            <div className="flex items-center gap-1.5 px-0.5">
                              <label
                                htmlFor="empresa-forgot-password"
                                className="text-xs font-semibold tracking-tight text-slate-600 dark:text-slate-300"
                              >
                                Nova senha
                              </label>
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-orange-500/80"
                                aria-hidden="true"
                              />
                            </div>
                            <div className="relative">
                              <input
                                id="empresa-forgot-password"
                                type={showForgotPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                value={forgotPassword}
                                onChange={(e) => {
                                  setForgotPassword(e.target.value);
                                  if (errorMsg) setErrorMsg(null);
                                }}
                                onKeyDown={handleCaps}
                                onKeyUp={handleCaps}
                                onBlur={() => setCapsLock(false)}
                                placeholder="Mín. 8 caracteres"
                                disabled={loading}
                                className="gio-input pr-10"
                              />
                              <button
                                type="button"
                                onClick={() => setShowForgotPassword((v) => !v)}
                                aria-label={showForgotPassword ? 'Ocultar senha' : 'Mostrar senha'}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-orange-500 cursor-pointer"
                              >
                                <i
                                  className={`bi ${showForgotPassword ? 'bi-eye-slash' : 'bi-eye'}`}
                                />
                              </button>
                            </div>
                          </div>

                          <div className="group flex flex-col gap-1">
                            <div className="flex items-center gap-1.5 px-0.5">
                              <label
                                htmlFor="empresa-forgot-password-confirm"
                                className="text-xs font-semibold tracking-tight text-slate-600 dark:text-slate-300"
                              >
                                Confirmar nova senha
                              </label>
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-orange-500/80"
                                aria-hidden="true"
                              />
                            </div>
                            <input
                              id="empresa-forgot-password-confirm"
                              type={showForgotPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              value={forgotPasswordConfirm}
                              onChange={(e) => {
                                setForgotPasswordConfirm(e.target.value);
                                if (errorMsg) setErrorMsg(null);
                              }}
                              placeholder="Repita a senha"
                              disabled={loading}
                              className="gio-input"
                            />
                          </div>
                        </div>

                        {capsLock && (
                          <p className="px-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                            <i className="bi bi-capslock-fill mr-1" />
                            Caps Lock está ativado
                          </p>
                        )}

                        {/* Requisitos obrigatórios da nova senha */}
                        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-[11px] dark:border-slate-800 dark:bg-slate-800/50">
                          <p className="mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Requisitos da nova senha
                          </p>
                          <ul className="grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-2">
                            {(
                              [
                                { ok: forgotPasswordCheck.minLength, label: 'Mín. 8 caracteres', full: false },
                                { ok: forgotPasswordCheck.hasUppercase, label: '1 letra maiúscula', full: false },
                                { ok: forgotPasswordCheck.hasLowercase, label: '1 letra minúscula', full: false },
                                { ok: forgotPasswordCheck.hasNumber, label: '1 número', full: false },
                                {
                                  ok: forgotPasswordCheck.hasSpecial,
                                  label: '1 caractere especial',
                                  full: true,
                                },
                              ] as const
                            ).map((rule) => (
                              <li
                                key={rule.label}
                                className={`flex items-center gap-1.5 font-medium transition-colors ${
                                  rule.full ? 'sm:col-span-2' : ''
                                } ${
                                  rule.ok
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                <i
                                  className={`bi ${
                                    rule.ok
                                      ? 'bi-check-circle-fill text-emerald-600 dark:text-emerald-400'
                                      : 'bi-circle text-slate-300 dark:text-slate-600'
                                  } text-[11px]`}
                                  aria-hidden="true"
                                />
                                <span>{rule.label}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <button
                          type="submit"
                          disabled={loading}
                          className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-orange-500/20 transition hover:bg-orange-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                        >
                          {loading ? (
                            <>
                              <i className="bi bi-arrow-repeat animate-spin" />
                              <span>Salvando nova senha…</span>
                            </>
                          ) : (
                            <>
                              <i className="bi bi-key-fill text-sm" />
                              <span>Salvar nova senha</span>
                            </>
                          )}
                        </button>

                        <div className="pt-1 text-center">
                          <button
                            type="button"
                            onClick={() => switchMode('login')}
                            className="text-xs font-semibold text-blue-600 transition hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                          >
                            Cancelar e voltar para o login
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </section>
            </div>
          </div>
        </main>

        {/* Footer oficial do LayoutLogin GIO */}
        <footer className="w-full bg-transparent">
          <div className="flex flex-wrap items-center justify-center gap-y-1 border-t border-white/10 px-6 py-4 text-center text-xs text-white/85 sm:text-sm">
            <span>Secretaria de Infraestrutura e Obras Públicas (SEIOP)</span>
            <span className="mx-2 opacity-60">•</span>
            <span>GIO Empresas</span>
            <span className="mx-2 opacity-60">•</span>
            <span>Ambiente seguro</span>
          </div>
        </footer>
      </div>
    </div>
  );
};
