import { Link } from 'react-router-dom'

export default function PlayerLink({ id, name }: { id: string; name: string }) {
  return (
    <Link to={`/jogadores/${id}`} className="hover:underline">
      {name}
    </Link>
  )
}
