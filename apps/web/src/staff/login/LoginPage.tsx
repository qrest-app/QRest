/** Mockup 10: log in (US-AUTH-01, D-AUTH-3: no sign-up). */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../auth';
import { USE_MOCKS } from '../config';
import { errorKey } from '../errors';
import { useI18n } from '../i18n';
import { useMessageText, type Message } from '../notice';
import { Alert, Button, Field, LanguageSwitch, TextInput } from '../ui';

export function LoginPage() {
  const { t } = useI18n();
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<Message | null>(null);
  const messageText = useMessageText();
  const [busy, setBusy] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = `${t('auth.title')} · QRest`;
  }, [t]);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!username.trim() || !password) {
      setError({ key: 'auth.missingFields' });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // StaffLayout's guard then opens the screen of the user's role.
      await login(username.trim(), password);
    } catch (caught) {
      setError({ key: errorKey(caught) });
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen">
      <div className="flex justify-end p-4">
        <LanguageSwitch />
      </div>
      <main id="main" className="mx-auto mt-6 max-w-md px-4 pb-12">
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm sm:p-10">
          <p className="text-4xl font-extrabold">
            Q<span className="text-blue-800">Rest</span>
          </p>
          <p className="mt-1 text-gray-700">{t('auth.audience')}</p>
          <h1 className="mt-6 text-2xl font-bold">{t('auth.title')}</h1>
          <form className="mt-5 space-y-5" onSubmit={submit} noValidate>
            {error && (
              <div ref={errorRef} tabIndex={-1}>
                <Alert tone="error">{messageText(error)}</Alert>
              </div>
            )}
            <Field label={t('auth.username')}>
              {(props) => (
                <TextInput
                  {...props}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              )}
            </Field>
            <Field label={t('auth.password')}>
              {(props) => (
                <div className="flex gap-2">
                  <TextInput
                    {...props}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <Button
                    onClick={() => setShowPassword((v) => !v)}
                    aria-pressed={showPassword}
                    aria-controls={props.id}
                  >
                    {showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  </Button>
                </div>
              )}
            </Field>
            <Button type="submit" variant="primary" className="w-full" busy={busy}>
              {busy ? t('auth.loggingIn') : t('auth.login')}
            </Button>
          </form>
          <div className="mt-6 space-y-1 border-t border-gray-200 pt-4 text-gray-700">
            <p>{t('auth.forgotPassword')}</p>
            <p>{t('auth.noSignUp')}</p>
            <p>{t('auth.sharedDevice')}</p>
          </div>
          {USE_MOCKS && (
            <div className="mt-6">
              <Alert tone="info" title={t('mock.title')}>
                <p>{t('mock.accounts')}</p>
                <p className="mt-1 font-mono text-sm">hkA / pw-hkA · techA / pw-techA · mgr1 / pw-mgr · admin1 / pw-admin</p>
              </Alert>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
