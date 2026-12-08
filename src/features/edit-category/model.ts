import { zodResolver } from "@hookform/resolvers/zod";
import * as Haptics from "expo-haptics";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { useCreateCategory, useUpdateCategory } from "@/entities/category/model";
import type { Schemas } from "@/shared/api/client";
import { problemMessage, problemType } from "@/shared/api/problem-message";

type Category = Schemas["Category"];

const editCategorySchema = z
  .object({
    level: z.enum(["category", "subcategory"]),
    name: z.string().trim().min(1, "Informe o nome").max(50, "Use até 50 caracteres"),
    kind: z.enum(["income", "bill", "daily"]),
    parentId: z.string(),
    color: z.string(),
    icon: z.string(),
  })
  .refine((values) => values.level === "category" || values.parentId !== "", {
    path: ["parentId"],
    message: "Escolha onde ela fica",
  });

export type EditCategoryValues = z.infer<typeof editCategorySchema>;

/** A new category's starting point: the section or parent the list opened the sheet from. */
export type CategoryStart = { initialKind?: Schemas["CategoryKind"]; initialParentId?: string; initialName?: string };

const SAVE_FAILED = "Não foi possível salvar. Tente de novo.";
const DUPLICATE_NAME = "Já existe uma categoria com esse nome.";

const defaultsOf = (category: Category | undefined, { initialKind, initialParentId, initialName }: CategoryStart) => {
  const parentId = category ? (category.parent_id ?? "") : (initialParentId ?? "");
  return {
    level: parentId ? "subcategory" : "category",
    name: category?.name ?? initialName ?? "",
    kind: category?.kind ?? initialKind ?? "daily",
    parentId,
    color: category?.color ?? "",
    icon: category?.icon ?? "circle-dashed",
  } satisfies EditCategoryValues;
};

/** Only the fields that changed: soldi-api runs a parent or kind rule even when the value is the same. */
const changesOf = (category: Category, values: EditCategoryValues): Schemas["UpdateCategory"] => {
  const parentId = values.level === "subcategory" ? values.parentId : null;
  const topLevel = parentId === null;
  return {
    ...(values.name !== category.name && { name: values.name }),
    ...(values.icon !== category.icon && { icon: values.icon }),
    ...(topLevel && values.kind !== category.kind && { kind: values.kind }),
    ...(topLevel && values.color !== "" && values.color !== category.color && { color: values.color }),
    ...(parentId !== (category.parent_id ?? null) && { parent_id: parentId }),
  };
};

const haptic = (type: Haptics.NotificationFeedbackType) => void Haptics.notificationAsync(type).catch(() => undefined);

export const useEditCategoryForm = (
  category: Category | undefined,
  start: CategoryStart,
  categories: Category[],
  onDone: (saved: Category) => void,
) => {
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const form = useForm<EditCategoryValues>({
    resolver: zodResolver(editCategorySchema),
    defaultValues: defaultsOf(category, start),
  });

  const onSubmit = () =>
    form.handleSubmit(async (values) => {
      const parent = categories.find((candidate) => candidate.id === values.parentId);
      const { initialKind } = start;
      // soldi-api takes a subcategory of another kind on the same side (D26), but only Saída under Economia.
      const openedKindFits =
        initialKind && parent && !parent.is_savings && (parent.kind === "income") === (initialKind === "income");
      const subcategoryKind = openedKindFits ? initialKind : (parent?.kind ?? values.kind);
      const save = category
        ? updateCategory.mutateAsync({ id: category.id, ...changesOf(category, values) })
        : createCategory.mutateAsync(
            values.level === "subcategory"
              ? { name: values.name, kind: subcategoryKind, icon: values.icon, parent_id: values.parentId }
              : {
                  name: values.name,
                  kind: values.kind,
                  icon: values.icon,
                  ...(values.color && { color: values.color }),
                },
          );
      await save.then(
        (saved) => {
          haptic(Haptics.NotificationFeedbackType.Success);
          onDone(saved);
        },
        () => haptic(Haptics.NotificationFeedbackType.Error),
      );
    })();

  const error = createCategory.error ?? updateCategory.error;
  const submitError =
    error && (problemType(error) === "duplicate-name" ? DUPLICATE_NAME : problemMessage(error, SAVE_FAILED));
  const pending = form.formState.isSubmitting || createCategory.isPending || updateCategory.isPending;

  return { form, onSubmit, pending, submitError };
};
