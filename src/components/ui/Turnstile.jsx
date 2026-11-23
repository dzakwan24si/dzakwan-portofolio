"use client";

import { useEffect, useRef, useImperativeHandle, forwardRef } from "react";

const Turnstile = forwardRef(function Turnstile(
  {
    siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    onSuccess,
    onError,
    onExpire,
    theme = "light",
    className = "",
  },
  ref
) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);

  useImperativeHandle(ref, () => ({
    reset: () => {
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.reset(widgetIdRef.current);
        } catch (err) {
          console.error("Error resetting Turnstile widget:", err);
        }
      }
    },
  }));

  useEffect(() => {
    let isMounted = true;

    if (!siteKey) {
      console.error("Cloudflare Turnstile site key is missing.");
      return;
    }

    const renderWidget = () => {
      if (!isMounted || !containerRef.current || !window.turnstile) return;

      // Hapus widget sebelumnya jika ada
      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
        widgetIdRef.current = null;
      }

      containerRef.current.innerHTML = "";

      try {
        const id = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: theme,
          callback: (token) => {
            if (isMounted && onSuccess) {
              onSuccess(token);
            }
          },
          "error-callback": (error) => {
            if (isMounted && onError) {
              onError(error);
            }
          },
          "expired-callback": () => {
            if (isMounted && onExpire) {
              onExpire();
            }
          },
        });
        widgetIdRef.current = id;
      } catch (err) {
        console.error("Failed to render Cloudflare Turnstile widget:", err);
      }
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const scriptId = "cf-turnstile-script";
      let script = document.getElementById(scriptId);

      if (!script) {
        script = document.createElement("script");
        script.id = scriptId;
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }

      const handleScriptLoad = () => {
        renderWidget();
      };

      script.addEventListener("load", handleScriptLoad);

      return () => {
        script.removeEventListener("load", handleScriptLoad);
        isMounted = false;
        if (widgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // ignore
          }
        }
      };
    }

    return () => {
      isMounted = false;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
      }
    };
  }, [siteKey, theme, onSuccess, onError, onExpire]);

  return (
    <div
      ref={containerRef}
      className={`min-h-[65px] flex items-center justify-center ${className}`}
    />
  );
});

export default Turnstile;
