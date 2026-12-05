import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useChangePassword } from "@/entities/session/model";
import { ApiError } from "@/shared/api/client";
import { problemMessage, problemType } from "@/shared/api/problem-message";
import { useToastStore } from "@/shared/ui/undo-toast";

const SHORT_PASSWORD = "A senha precisa de pelo menos 8 caracteres";
const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";

// soldi-api counts characters, not UTF-16 units: an emoji is one.
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().refine((password) => [...password].length >= 8, SHORT_PASSWORD),
});

type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export const useChangePasswordForm = (onDone: () => void) => {
  const changePassword = useChangePassword();
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });

  const onSubmit = form.handleSubmit(async ({ currentPassword, newPassword }) => {
    try {
      await changePassword.mutateAsync({ current_password: currentPassword, new_password: newPassword });
      useToastStore.getState().show({ message: "Senha alterada" });
      onDone();
    } catch (error) {
      if (problemType(error) === "wrong-password") {
        form.setError("currentPassword", { message: "Senha atual incorreta" });
      } else if (error instanceof ApiError && error.status === 422) {
        form.setError("newPassword", { message: SHORT_PASSWORD });
      } else {
        form.setError("root", { message: problemMessage(error, SAVE_FAILED) });
      }
    }
  });

  return { form, onSubmit };
};
