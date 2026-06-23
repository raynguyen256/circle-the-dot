import type { PropsWithChildren, ReactNode } from 'react'

type ModalCardProps = PropsWithChildren<{
  actions?: ReactNode
  eyebrow?: string
  title: string
}>

export function ModalCard({ actions, children, eyebrow, title }: ModalCardProps) {
  return (
    <section className="modal-card">
      {eyebrow ? <div className="modal-card__eyebrow">{eyebrow}</div> : null}
      <h2 className="modal-card__title">{title}</h2>
      <div className="modal-card__content">{children}</div>
      {actions ? <div className="modal-card__actions">{actions}</div> : null}
    </section>
  )
}
