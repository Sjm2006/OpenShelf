import { Link } from 'react-router-dom';

export default function Logo({ to = '/' }) {
  return (
    <Link to={to} className="logo" aria-label="OpenShelf home">
      <b>OpenShelf</b>
      <i>FREE DIGITAL LIBRARY</i>
    </Link>
  );
}
