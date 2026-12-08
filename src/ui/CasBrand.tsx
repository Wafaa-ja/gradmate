import './cas.css'

/**
 * Header of the KFUPM Central Authentication Service page, shared by the mock sign-in screens so
 * they match what graduates already know. The screens stay marked as a demo and never ask for a
 * password.
 */
export function CasBrand({ badge }: { badge: string }) {
  return (
    <div className="cas__brand">
      <svg className="cas__logo" viewBox="0 0 80 94" aria-hidden="true">
        <path fillRule="evenodd" d="M0 0h80v94H0zM8 8v78h64V8z" />
        <path d="M16 86V45c0-12 12-21 24-25 12 4 24 13 24 25v41z" />
      </svg>
      <p className="cas__word" dir="ltr" lang="en">
        KFUPM <span>Central Authentication Service</span>
      </p>
      <span className="cas__demo">{badge}</span>
    </div>
  )
}
