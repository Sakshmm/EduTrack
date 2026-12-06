import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { EmptyState } from "../components/ui";

export default function NotFoundPage() {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <EmptyState
        icon={Compass}
        title="Page not found"
        description="The page you are looking for does not exist or has moved."
        action={
          <Link to="/" className="text-sm font-medium text-brand-700 hover:text-brand-800">
            Go to your dashboard →
          </Link>
        }
      />
    </div>
  );
}
