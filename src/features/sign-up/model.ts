import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useSignUp } from "@/entities/session/model";

// soldi-api counts characters, not UTF-16 units: an emoji is one.
const signUpSchema = z.object({
  name: z.string().trim().min(1, "Informe seu nome"),
  email: z.string().trim().email("E-mail inválido"),
  password: z.string().refine((password) => [...password].length >= 8, "A senha precisa de pelo menos 8 caracteres"),
});

export type SignUpFormValues = z.infer<typeof signUpSchema>;

export const useSignUpForm = () => {
  const signUp = useSignUp();
  const form = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  const onSubmit = form.handleSubmit((values) => signUp.mutate(values));

  return { form, onSubmit, signUp };
};
