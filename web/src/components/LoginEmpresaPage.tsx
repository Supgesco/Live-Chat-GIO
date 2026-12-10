import React, { useState } from 'react';
import { chatApi, extractApiError, saveAuthToken } from '@/api/chatApi';
import type { CompanyLoginResponse } from '@/types';

interface LoginEmpresaPageProps {
  noticeMessage?: string | null;
  canReturnToPanel?: boolean;
  onReturnToPanel?: () => void;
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
  // Se o usuário digitar letras ou '@', mantém como e-mail sem máscara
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

/**
 * Tela de login das empresas contratadas — fiel ao padrão visual oficial do GIO
 * (`sgo/web/src/layouts/LayoutLogin.tsx` + `FundoGio` + `SecaoInformacoes` + `SecaoFormulario`).
 */
export const LoginEmpresaPage: React.FC<LoginEmpresaPageProps> = ({
  noticeMessage,
  canReturnToPanel = false,
  onReturnToPanel,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showForgotHelp, setShowForgotHelp] = useState(false);

  // Campos de login
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  // Campos de primeiro acesso
  const [regCnpj, setRegCnpj] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regContact, setRegContact] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);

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

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setErrorMsg(null);
    setShowForgotHelp(false);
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

  const handleRegisterSubmit = async (e: React.FormEvent) => {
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
    if (regPassword.length < 6) {
      setErrorMsg('A senha deve conter no mínimo 6 caracteres.');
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
      const result = await chatApi.companyRegister({
        cnpj: digits,
        email: regEmail.trim(),
        contact_name: regContact.trim() || undefined,
        password: regPassword,
        password_confirmation: regPasswordConfirm,
      });
      saveAuthToken(result.token, true);
      onAuthenticated(result);
    } catch (err) {
      setErrorMsg(extractApiError(err, 'Não foi possível ativar o acesso da empresa.'));
      triggerShake();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen min-h-[100dvh] flex-col overflow-hidden text-white">
      {/* Fundo institucional oficial do GIO (FundoGio) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(135deg,#041D33_0%,#083B66_50%,#075F9A_100%)]"
      >
        {/* Grid técnico */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff_1px,transparent_1px),linear-gradient(to_bottom,#ffffff_1px,transparent_1px)] bg-[size:40px_40px] opacity-[0.04]" />

        {/* Overlay com a mesma paleta do cabeçalho */}
        <div className="absolute inset-0 z-[1] bg-[radial-gradient(circle_at_10%_20%,#0f172a_0%,transparent_45%),radial-gradient(circle_at_90%_80%,#1e3a8a_0%,transparent_45%),radial-gradient(circle_at_100%_100%,#2563eb_0%,transparent_50%)] opacity-30" />

        {/* Linha decorativa 1 */}
        <div className="absolute left-[-100px] top-[-200px] z-[1] h-[600px] w-[600px] rounded-full border border-dashed border-white/10" />

        {/* Linha decorativa 2 */}
        <div className="absolute bottom-[-100px] right-[5%] z-[1] h-[400px] w-[400px] rotate-45 border border-dashed border-white/10" />
      </div>

      {/* Conteúdo */}
      <div className="relative z-10 flex min-h-screen min-h-[100dvh] flex-col">
        {/* Header oficial do LayoutLogin GIO */}
        <header className="w-full bg-transparent">
          <div className="mx-auto flex w-full items-center justify-between gap-4 px-6 py-4">
            <img
              src="/assets/govlogo.png"
              alt="Governo do Estado do Rio de Janeiro"
              className="h-10 w-auto"
            />

            {canReturnToPanel && onReturnToPanel && (
              <button
                type="button"
                onClick={onReturnToPanel}
                className="group inline-flex shrink-0 items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white ring-1 ring-white/20 backdrop-blur-sm transition-all hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 cursor-pointer sm:text-sm"
              >
                <i
                  className="bi bi-arrow-left text-sm leading-none transition-transform group-hover:-translate-x-0.5"
                  aria-hidden="true"
                />
                <span>Voltar ao Painel</span>
              </button>
            )}
          </div>
        </header>

        {/* Main: layout dividido idêntico ao GIO Login */}
        <main className="flex flex-1 flex-col items-center justify-center">
          <div className="w-full max-w-[1400px] px-4 pb-10 pt-4 sm:px-6 sm:pb-12 sm:pt-6">
            <div className="flex flex-1 flex-col items-center justify-center gap-10 p-2 sm:p-6 lg:flex-row lg:gap-18">
              {/* Coluna esquerda — SecaoInformacoes padrão GIO */}
              <section className="flex w-full flex-col items-center justify-center lg:max-w-[580px] lg:items-start">
                {/* Identificação institucional */}
                <div className="inline-flex w-fit items-center gap-2 rounded-[20px] border border-sgo-sky/30 bg-sgo-sky/12 px-4 py-1.5 text-xs font-semibold uppercase tracking-[1px] text-sgo-sky">
                  SEIOP • Governo do Estado do Rio de Janeiro
                </div>

                {/* Título */}
                <h1 className="mt-5 max-w-2xl text-center text-3xl font-bold tracking-tight md:text-4xl lg:text-left">
                  Canal de Atendimento para{' '}
                  <span className="text-sgo-sky">Empresas Contratadas</span>
                </h1>

                {/* Descrição */}
                <p className="mt-5 max-w-2xl text-center text-base leading-7 text-white/90 md:text-lg lg:text-left">
                  Plataforma oficial e privada para comunicação direta com a SUBFISCO, envio de
                  medições, documentos técnicos e acompanhamento de encaminhamentos dos seus
                  contratos.
                </p>

                {/* Recursos (ItemRecurso padrão GIO) */}
                <div className="mt-7 flex flex-wrap justify-center gap-3 lg:justify-start">
                  {RECURSOS.map((item) => (
                    <div
                      key={item.label}
                      className="inline-flex items-center gap-2 rounded-[10px] border border-white/12 bg-white/6 px-3.5 py-2 text-[13px] font-medium text-[#E9EDF1] backdrop-blur-[4px]"
                    >
                      <span className="text-yellow-400">
                        <i className={`bi ${item.icon}`} aria-hidden="true" />
                      </span>
                      <span>{item.label}</span>
                    </div>
                  ))}
                </div>

                {/* Indicadores (ItemIndicador padrão GIO) */}
                <div className="mt-10 flex flex-wrap justify-center gap-x-8 gap-y-4 lg:justify-start">
                  {INDICADORES.map((label) => (
                    <div key={label} className="border-l-2 border-orange-500 pl-4">
                      <p className="text-sm text-white/95">{label}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Coluna direita — SecaoFormulario padrão GIO */}
              <section
                className={`relative w-full max-w-[420px] overflow-hidden rounded-2xl border border-transparent bg-white p-6 text-gray-900 shadow-2xl transition-colors dark:border-slate-800 dark:bg-gray-900/95 dark:text-slate-100 ${
                  shaking ? 'animate-tremidinha' : 'animate-[surgir_0.35s_ease-out_both]'
                }`}
              >
                {/* Faixa superior laranja assinatura GIO */}
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[4px] rounded-t-2xl bg-orange-500/90"
                />

                {/* Logo GIO EMP centralizada */}
                <div className="mb-4 mt-3 flex items-end justify-center gap-1.5">
                  <img
                    src="/assets/LogoGioEmpresas.svg?v=3"
                    alt="GIO Empresas"
                    className="block h-12 w-auto object-contain dark:hidden"
                  />
                  <img
                    src="/assets/LogoGioEmpresasBranca.svg?v=3"
                    alt="GIO Empresas"
                    className="hidden h-12 w-auto object-contain dark:block"
                  />
                  <span
                    aria-hidden="true"
                    className="relative select-none text-[1.85rem] font-extrabold leading-none tracking-[0.02em] text-[#0b3d91] dark:text-white"
                  >
                    EMP
                    <span className="absolute left-0 top-[47%] h-[3.6px] w-[0.88rem] bg-[#f59e0b] dark:bg-white" />
                  </span>
                </div>

                {/* Título do Card */}
                <div className="mb-6 text-center">
                  <h2 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
                    {mode === 'login' ? 'Acesse sua conta' : 'Primeiro acesso'}
                  </h2>
                  <p className="mt-1.5 text-sm text-gray-500 dark:text-slate-400">
                    {mode === 'login'
                      ? 'Entre com o CNPJ ou e-mail da sua empresa'
                      : 'Valide o CNPJ cadastrado na SEIOP e crie sua senha'}
                  </p>
                </div>

                {noticeMessage && !errorMsg && (
                  <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                    <i className="bi bi-info-circle-fill mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span>{noticeMessage}</span>
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  >
                    <i className="bi bi-exclamation-octagon-fill mt-0.5 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {mode === 'login' ? (
                  <form className="space-y-4" onSubmit={handleLoginSubmit} noValidate>
                    {/* CNPJ ou E-mail */}
                    <div>
                      <label
                        htmlFor="empresa-login-identifier"
                        className="mb-1.5 block text-xs font-semibold text-gray-700 dark:text-slate-200"
                      >
                        CNPJ ou E-mail corporativo <span className="text-orange-500">*</span>
                      </label>
                      <input
                        id="empresa-login-identifier"
                        type="text"
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => {
                          setIdentifier(formatIdentifierSmart(e.target.value));
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder="00.000.000/0001-00 ou contato@empresa.com.br"
                        disabled={loading}
                        className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 placeholder-gray-400 shadow-2xs transition focus:border-[#005a92] focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 disabled:opacity-60 dark:border-slate-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500"
                      />
                    </div>

                    {/* Senha */}
                    <div>
                      <label
                        htmlFor="empresa-login-password"
                        className="mb-1.5 block text-xs font-semibold text-gray-700 dark:text-slate-200"
                      >
                        Senha <span className="text-orange-500">*</span>
                      </label>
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
                          className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 pr-10 text-sm text-gray-900 placeholder-gray-400 shadow-2xs transition focus:border-[#005a92] focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 disabled:opacity-60 dark:border-slate-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                          disabled={loading}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 transition hover:text-orange-500/90 dark:text-slate-400 dark:hover:text-orange-400 cursor-pointer"
                        >
                          <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                        </button>
                      </div>
                      {capsLock && (
                        <p className="mt-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                          <i className="bi bi-capslock-fill mr-1" />
                          Caps Lock está ativado
                        </p>
                      )}
                    </div>

                    {/* Manter conectado */}
                    <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-slate-400 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-gray-300 text-orange-500 focus:ring-orange-500/40"
                      />
                      <span>Manter minha empresa conectada</span>
                    </label>

                    {/* Botão Entrar (laranja padrão GIO) */}
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-orange-500/90 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-orange-500/80 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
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
                    <div className="flex items-center gap-3">
                      <div className="h-px flex-1 bg-gray-200 dark:bg-slate-800" />
                      <span className="text-xs text-gray-400 dark:text-slate-500">ou</span>
                      <div className="h-px flex-1 bg-gray-200 dark:bg-slate-800" />
                    </div>

                    {/* Primeiro acesso + Esqueci senha */}
                    <div className="space-y-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#005a92]/25 bg-sky-50/70 px-4 py-2 text-xs font-bold text-[#005a92] transition hover:bg-sky-100/80 dark:border-sky-500/30 dark:bg-sky-950/40 dark:text-sky-300 dark:hover:bg-sky-950/70 cursor-pointer"
                      >
                        <i className="bi bi-building-add" />
                        <span>Primeiro acesso? Ativar acesso da empresa</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowForgotHelp((prev) => !prev)}
                        className="text-xs font-medium text-blue-600 transition hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                      >
                        Esqueceu sua senha?
                      </button>

                      {showForgotHelp && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-left text-[11px] leading-relaxed text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
                          <strong className="block text-slate-800 dark:text-slate-100">
                            Redefinição de senha corporativa
                          </strong>
                          Para redefinir a senha ou solicitar credenciamento, entre em contato com a
                          equipe da <strong>SUBFISCO / SEIOP</strong> informando o CNPJ da empresa
                          contratada.
                        </div>
                      )}
                    </div>
                  </form>
                ) : (
                  <form className="space-y-3.5" onSubmit={handleRegisterSubmit} noValidate>
                    {/* CNPJ */}
                    <div>
                      <label
                        htmlFor="empresa-reg-cnpj"
                        className="mb-1 block text-xs font-semibold text-gray-700 dark:text-slate-200"
                      >
                        CNPJ da Empresa <span className="text-orange-500">*</span>
                      </label>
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
                        className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 font-mono text-sm text-gray-900 placeholder-gray-400 shadow-2xs transition focus:border-[#005a92] focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 disabled:opacity-60 dark:border-slate-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500"
                      />
                    </div>

                    {/* E-mail corporativo */}
                    <div>
                      <label
                        htmlFor="empresa-reg-email"
                        className="mb-1 block text-xs font-semibold text-gray-700 dark:text-slate-200"
                      >
                        E-mail corporativo <span className="text-orange-500">*</span>
                      </label>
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
                        className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 placeholder-gray-400 shadow-2xs transition focus:border-[#005a92] focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 disabled:opacity-60 dark:border-slate-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500"
                      />
                    </div>

                    {/* Responsável */}
                    <div>
                      <label
                        htmlFor="empresa-reg-contact"
                        className="mb-1 block text-xs font-semibold text-gray-700 dark:text-slate-200"
                      >
                        Responsável / Engenheiro (Opcional)
                      </label>
                      <input
                        id="empresa-reg-contact"
                        type="text"
                        value={regContact}
                        onChange={(e) => setRegContact(e.target.value)}
                        placeholder="Ex: Eng. Residente"
                        disabled={loading}
                        className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 placeholder-gray-400 shadow-2xs transition focus:border-[#005a92] focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 disabled:opacity-60 dark:border-slate-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500"
                      />
                    </div>

                    {/* Senha + Confirmar */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="empresa-reg-password"
                          className="mb-1 block text-xs font-semibold text-gray-700 dark:text-slate-200"
                        >
                          Criar senha <span className="text-orange-500">*</span>
                        </label>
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
                            placeholder="Mín. 6 caracteres"
                            disabled={loading}
                            className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 pr-9 text-sm text-gray-900 placeholder-gray-400 shadow-2xs transition focus:border-[#005a92] focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 disabled:opacity-60 dark:border-slate-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500"
                          />
                          <button
                            type="button"
                            onClick={() => setShowRegPassword((v) => !v)}
                            aria-label={showRegPassword ? 'Ocultar senha' : 'Mostrar senha'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-orange-500 cursor-pointer"
                          >
                            <i className={`bi ${showRegPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="empresa-reg-password-confirm"
                          className="mb-1 block text-xs font-semibold text-gray-700 dark:text-slate-200"
                        >
                          Confirmar senha <span className="text-orange-500">*</span>
                        </label>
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
                          className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 placeholder-gray-400 shadow-2xs transition focus:border-[#005a92] focus:outline-none focus:ring-2 focus:ring-[#005a92]/20 disabled:opacity-60 dark:border-slate-700 dark:bg-gray-800 dark:text-slate-100 dark:placeholder-slate-400 dark:focus:border-sky-500"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-orange-500/90 px-4 py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-orange-500/80 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                    >
                      {loading ? (
                        <>
                          <i className="bi bi-arrow-repeat animate-spin" />
                          <span>Validando CNPJ…</span>
                        </>
                      ) : (
                        <span>Ativar acesso e entrar</span>
                      )}
                    </button>

                    <div className="pt-1 text-center">
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="text-xs font-medium text-blue-600 transition hover:text-blue-700 hover:underline dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                      >
                        Já possui cadastro? Voltar para o login
                      </button>
                    </div>
                  </form>
                )}
              </section>
            </div>
          </div>
        </main>

        {/* Footer oficial do LayoutLogin GIO */}
        <footer className="w-full bg-transparent">
          <div className="flex flex-wrap justify-center border-t border-white/10 px-6 py-4 text-center text-xs text-white/90 sm:text-sm">
            Secretaria de Infraestrutura de Obras Públicas (SEIOP)
            <span className="mx-2">•</span>
            GIO Empresas
            <span className="mx-2">•</span>
            Ambiente seguro
          </div>
        </footer>
      </div>
    </div>
  );
};
