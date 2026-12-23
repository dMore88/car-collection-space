import { Link } from 'react-router'

export function NotFound() {
  return (
    <div className="grid h-full place-items-center text-sm text-neutral-600">
      <p>
        Page not found. <Link className="underline" to="/">Back to the app</Link>
      </p>
    </div>
  )
}
