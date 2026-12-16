import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useSignUp } from "@/entities/session/model";

// soldi-api counts characters, not UTF-16 units: an emoji is one.
const signUpSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Informe seu nome")
      .refine((name) => [...name].length <= 100, "Use até 100 caracteres."),
    email: z.string().trim().email("E-mail inválido"),
    password: z
      .string()
      .refine((password) => [...password].length >= 8, "A senha precisa de pelo menos 8 caracteres")
      .refine((password) => [...password].length <= 128, "Use até 128 caracteres."),
    passwordConfirmation: z.string(),
  })
  .refine((values) => values.password === values.passwordConfirmation, {
    message: "As senhas não conferem.",
    path: ["passwordConfirmation"],
  });

export type SignUpFormValues = z.infer<typeof signUpSchema>;

export const useSignUpForm = () => {
  const signUp = useSignUp();
  const form = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "", passwordConfirmation: "" },
  });

  const submitValid = form.handleSubmit(({ name, email, password }) => signUp.mutate({ name, email, password }));
  const onSubmit = () => {
    signUp.reset();
    return submitValid();
  };

  return { form, onSubmit, signUp };
};
