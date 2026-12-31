"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "./Dialog";

type Preview = { subject: string; text: string; emailReady: boolean };

export function WeeklyPreview({ load, onClose }: { load: () => Promise<Preview>; onClose: () => void }) {
  const [mail, setMail] = useState<Preview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    load().then(setMail, (e: Error) => setError(e.message));
    // Load once, when the preview opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Dialog title="Weekly email" onClose={onClose}>
      <p className="mt-2 text-slate-600">
        {mail && !mail.emailReady
          ? "Email sending is not set up yet, so this will not go out."
          : "Goes out every Friday afternoon. This is how it would look now."}
      </p>
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      {mail && (
        <div className="mt-4 rounded-lg bg-navy-50 p-4">
          <p className="font-semibold">{mail.subject}</p>
          <p className="mt-3 whitespace-pre-line break-words text-[15px]">{mail.text}</p>
        </div>
      )}
      <Button variant="secondary" className="mt-6" onClick={onClose}>
        Close
      </Button>
    </Dialog>
  );
}
