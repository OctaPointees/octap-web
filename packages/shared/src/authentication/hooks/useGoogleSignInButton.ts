import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../components/useTheme';
import type { ConsoleIdentity } from '../lib/core';
import { assertLoginNonce, loadGoogleIdentity, newLoginNonce } from '../lib/google';
import { verifyGoogleCredential } from '../lib/identity';
import { useAuth } from './useAuth';
import { currentLanguage, t } from '../../i18n';
import { useLanguage } from '../../language/components';

/** Google renders its button between 200 and 400 pixels wide. */
const buttonWidth = (available: number) => Math.round(Math.max(200, Math.min(400, available)));

/**
 * Renders Google's sign-in button into `ref` and signs the user in when it succeeds. Build a
 * custom form around it; `GoogleSignInForm` is the default one.
 */
export function useGoogleSignInButton({
  onSignedIn,
}: { onSignedIn?: (identity: ConsoleIdentity) => void } = {}) {
  const { clientId, api, signIn } = useAuth();
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const signedIn = useRef(onSignedIn);
  useEffect(() => {
    signedIn.current = onSignedIn;
  });
  // Google's button comes in light and dark; it follows the page's theme.
  const { dark } = useTheme();
  const darkRef = useRef(dark);
  /** Draws the button again, once it's on the page. */
  const redraw = useRef<(() => void) | null>(null);
  useEffect(() => {
    darkRef.current = dark;
    redraw.current?.();
  }, [dark]);
  // Google writes the button in the page's language, so a switch draws it again.
  const { language } = useLanguage();
  useEffect(() => {
    redraw.current?.();
  }, [language]);

  useEffect(() => {
    if (!clientId) return;
    let active = true;
    let submitting = false;
    const nonce = newLoginNonce();
    let stopObserving = () => {};
    void loadGoogleIdentity()
      .then((sdk) => {
        if (!active || !ref.current) return;
        sdk.initialize({
          client_id: clientId,
          nonce,
          auto_select: false,
          callback: (response) => {
            if (!active || submitting) return;
            submitting = true;
            setBusy(true);
            setError('');
            void (async () => {
              try {
                assertLoginNonce(response.credential, nonce);
                // The SDK times the request out after 30 seconds.
                const identity = await verifyGoogleCredential(api, response.credential);
                if (!active) return;
                signIn(identity, response.credential);
                signedIn.current?.(identity);
              } catch (cause) {
                if (active)
                  setError(
                    cause instanceof Error
                      ? cause.message
                      : t('authentication.useGoogleSignInButton.signInFailedTryAgain'),
                  );
              } finally {
                if (active) {
                  submitting = false;
                  setBusy(false);
                }
              }
            })();
          },
        });
        // Google draws the button at a fixed pixel width, theme and language, so draw it again
        // whenever the container's width, the page's theme or its language changes.
        const container = ref.current;
        let width = 0;
        let drawnDark: boolean | undefined;
        let drawnLanguage = '';
        let frame = 0;
        const render = () => {
          const next = buttonWidth(container.clientWidth);
          const language = currentLanguage();
          if (
            !active ||
            (next === width && darkRef.current === drawnDark && language === drawnLanguage)
          )
            return;
          width = next;
          drawnDark = darkRef.current;
          drawnLanguage = language;
          container.replaceChildren();
          sdk.renderButton(container, {
            theme: drawnDark ? 'filled_black' : 'outline',
            size: 'large',
            text: 'signin_with',
            width: next,
            // Google writes the button in the page's language, not the browser's.
            locale: language === 'vi' ? 'vi' : 'en',
          });
        };
        render();
        redraw.current = render;
        const observer = new ResizeObserver(() => {
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(render);
        });
        observer.observe(container);
        stopObserving = () => {
          redraw.current = null;
          cancelAnimationFrame(frame);
          observer.disconnect();
        };
      })
      .catch((cause) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : t('authentication.useGoogleSignInButton.googleSignInCouldNotLoad'),
          );
      });
    return () => {
      active = false;
      stopObserving();
    };
  }, [clientId, api, signIn, attempt]);

  return {
    /** Attach to an empty element: Google draws its button inside it. */
    ref,
    /** False when the portal has no Google client ID configured. */
    configured: !!clientId,
    /** True while Core verifies the Google token. */
    busy,
    error,
    /** Loads the button again after an error. */
    retry: () => {
      setError('');
      setAttempt((value) => value + 1);
    },
  };
}
