import { createElement, Fragment } from 'react'

/**
 * Text that comes out of the furnace: each letter appears white-hot and cools
 * to its final colour. Lines are passed as an array; the full text stays
 * readable to assistive tech via aria-label.
 */
export function HotText({ lines, as = 'h1', className, delay = 0, id }: {
  lines: string[]; as?: 'h1' | 'h2' | 'p'; className?: string; delay?: number; id?: string
}) {
  let i = 0
  const children = lines.map((line, li) => (
    <span className="hot-line" key={li} aria-hidden="true">
      {line.split(' ').map((word, wi, arr) => (
        <Fragment key={wi}>
          <span className="hot-word">
            {[...word].map((ch) => {
              const d = delay + i++ * 0.028
              return <span className="hot-ch" key={i} style={{ animationDelay: `${d}s` }}>{ch}</span>
            })}
          </span>
          {wi < arr.length - 1 && ' '}
        </Fragment>
      ))}
    </span>
  ))
  return createElement(as, { className: `hot-text ${className ?? ''}`, 'aria-label': lines.join(' '), id }, children)
}
