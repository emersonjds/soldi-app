import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useRequestPasswordReset } from "@/entities/session/model";

const RESEND_COOLDOWN_SECONDS = 30;

const resetPasswordSchema = z.object({ email: z.string().trim().email("E-mail inválido") });

/** Sends the link, then holds "Enviar de novo" for 30 s; the sent state never depends on the e-mail existing. */
export const useResetPasswordForm = () => {
  const requestReset = useRequestPasswordReset();
  const [sentTo, setSentTo] = useState<string>();
  const [secondsLeft, setSecondsLeft] = useState(0);
  const form = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email: "" },
  });

  const counting = secondsLeft > 0;
  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(() => setSecondsLeft((left) => Math.max(left - 1, 0)), 1000);
    return () => clearInterval(timer);
  }, [counting]);

  const send = (email: string) =>
    requestReset.mutate(email, {
      onSuccess: () => {
        setSentTo(email);
        setSecondsLeft(RESEND_COOLDOWN_SECONDS);
      },
    });

  const onSubmit = form.handleSubmit(({ email }) => send(email));

  return { form, onSubmit, send, requestReset, sentTo, secondsLeft };
};
