import type { ButtonHTMLAttributes, PropsWithChildren } from 'react'

type BaseButtonProps = PropsWithChildren<
  ButtonHTMLAttributes<HTMLButtonElement> & {
    fullWidth?: boolean
  }
>

export function PrimaryButton({ children, className = '', fullWidth, ...props }: BaseButtonProps) {
  return (
    <button
      {...props}
      className={`action-button action-button--primary ${fullWidth ? 'action-button--full' : ''} ${className}`.trim()}
    >
      {children}
    </button>
  )
}

export function SecondaryButton({ children, className = '', fullWidth, ...props }: BaseButtonProps) {
  return (
    <button
      {...props}
      className={`action-button action-button--secondary ${fullWidth ? 'action-button--full' : ''} ${className}`.trim()}
    >
      {children}
    </button>
  )
}
