"use client";

import { forwardRef } from "react";
import { Turnstile as MarsidevTurnstile } from "@marsidev/react-turnstile";

const DEFAULT_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "0x4AAAAAAGOhqpz_l_x_pdp0";

const Turnstile = forwardRef(function Turnstile(
  {
    siteKey = DEFAULT_SITE_KEY,
    onSuccess,
    onError,
    onExpire,
    theme = "light",
    className = "",
    ...props
  },
  ref
) {
  const activeSiteKey = siteKey || DEFAULT_SITE_KEY;

  return (
    <div className={`min-h-[65px] flex items-center justify-center ${className}`}>
      <MarsidevTurnstile
        ref={ref}
        siteKey={activeSiteKey}
        onSuccess={onSuccess}
        onError={onError}
        onExpire={onExpire}
        options={{
          theme: theme,
        }}
        {...props}
      />
    </div>
  );
});

export default Turnstile;
