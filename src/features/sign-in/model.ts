import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useSignIn } from "@/entities/session/model";

const signInSchema = z.object({
  email: z.string().email("Informe um e-mail válido"),
  password: z.string().min(1, "Informe sua senha"),
});

export type SignInFormValues = z.infer<typeof signInSchema>;

export const useSignInForm = () => {
  const signIn = useSignIn();
  const form = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = form.handleSubmit((values) => signIn.mutateAsync(values));

  return { form, onSubmit, signIn };
};
