import * as React from "react";
import { Button } from "@/components/ui/button";
import { reportLovableError } from "@/lib/lovable-error-reporting";

type Props = { children: React.ReactNode; label?: string };
type State = { error: Error | null };

/** App-wide error boundary: keeps one broken panel from taking down the whole DP session. */
export class DPErrorBoundary extends React.Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error) {
    reportLovableError(error, { boundary: "dp_error_boundary" });
  }

  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        role="alert"
        className="flex min-h-[40vh] flex-col items-center justify-center gap-3 border border-border bg-card p-6 text-center"
      >
        <h2 className="dp-display text-lg font-black uppercase tracking-tight">
          {this.props.label ?? "Something broke here"}
        </h2>
        <p className="max-w-md text-sm text-muted-foreground">
          This section failed to load. Your saved data on this device is untouched — try again, and
          if it keeps failing reload the page.
        </p>
        <Button className="min-h-11" onClick={() => this.setState({ error: null })}>
          Try again
        </Button>
      </div>
    );
  }
}
