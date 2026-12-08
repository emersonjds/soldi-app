import { Tags } from "lucide-react-native";
import { Controller, useWatch } from "react-hook-form";
import { ActivityIndicator, ScrollView, View } from "react-native";

import { useCategories } from "@/entities/category/model";
import { CategoryChips } from "@/entities/category/ui";
import type { Schemas } from "@/shared/api/client";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { CATEGORY_COLORS, CATEGORY_ICON_NAMES, CategoryIcon } from "@/shared/ui/category-icon";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorState } from "@/shared/ui/error-state";
import { Input } from "@/shared/ui/input";
import { SheetHeader } from "@/shared/ui/sheet-header";
import { Text } from "@/shared/ui/text";
import { Toggle } from "@/shared/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/toggle-group";

import { type CategoryStart, useEditCategoryForm } from "./model";

type Category = Schemas["Category"];

const KIND_LABELS = { income: "Entrada", bill: "Conta", daily: "Diário" } as const;
const LEVELS = [
  { value: "category", label: "Categoria" },
  { value: "subcategory", label: "Subcategoria" },
] as const;

const SEGMENT = { group: "flex-row gap-1 rounded-xl bg-muted p-1", item: "h-11 flex-1 rounded-lg" } as const;
const segmentItem = (selected: boolean) => cn(SEGMENT.item, selected ? "bg-brand" : "bg-transparent");
const segmentText = (selected: boolean) =>
  cn("text-body-md font-semibold", selected ? "text-brand-foreground" : "text-muted-foreground");

const PRIMARY = "h-13 rounded-[14px] bg-brand active:bg-brand-hover";
const PRIMARY_TEXT = "text-base leading-6 font-semibold text-brand-foreground";

const FieldError = ({ message }: { message?: string | null }) =>
  message ? <Text className="text-destructive">{message}</Text> : null;

const SectionLabel = ({ children }: { children: string }) => (
  <Text className="text-label-md font-semibold text-foreground">{children}</Text>
);

type Option<Value extends string> = { value: Value; label: string };

const Segmented = <Value extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly Option<Value>[];
  value: Value;
  onChange: (value: Value) => void;
}) => (
  <ToggleGroup
    type="single"
    value={value}
    onValueChange={(next) => {
      const picked = options.find((option) => option.value === next);
      if (picked) onChange(picked.value);
    }}
    className={SEGMENT.group}
  >
    {options.map((option) => (
      <ToggleGroupItem key={option.value} value={option.value} className={segmentItem(value === option.value)}>
        <Text numberOfLines={1} className={segmentText(value === option.value)}>
          {option.label}
        </Text>
      </ToggleGroupItem>
    ))}
  </ToggleGroup>
);

/** soldi-api keeps income's kind; on edit only Conta and Diário swap (D27). */
const editableKinds = (category?: Category): Schemas["CategoryKind"][] => {
  if (!category) return ["income", "bill", "daily"];
  return category.kind === "income" ? [] : ["bill", "daily"];
};

type EditCategorySheetProps = CategoryStart & {
  category?: Category;
  onClose: () => void;
  /** Runs with the saved category before `onClose`. */
  onSaved?: (saved: Category) => void;
};

/** Nova/Editar categoria: a category with its kind and color, or a subcategory that takes its parent's (D26). */
export const EditCategorySheet = ({ category, onClose, onSaved, ...start }: EditCategorySheetProps) => {
  const categories = useCategories();
  const all = categories.data ?? [];
  const { form, onSubmit, pending, submitError } = useEditCategoryForm(category, start, all, (saved) => {
    onSaved?.(saved);
    onClose();
  });
  const [level, kind, parentId, color, icon] = useWatch({
    control: form.control,
    name: ["level", "kind", "parentId", "color", "icon"],
  });
  const { errors } = form.formState;

  const currentParent = all.find((candidate) => candidate.id === category?.parent_id);
  const cofrinho = currentParent?.is_savings === true;
  const parent = all.find((candidate) => candidate.id === parentId);
  // soldi-api keeps income and outflows on their own side.
  const sameSide = (candidate: Category) => !category || (candidate.kind === "income") === (category.kind === "income");
  const parents = all.filter(
    (candidate) => candidate.parent_id == null && candidate.id !== category?.id && sameSide(candidate),
  );
  const kinds = editableKinds(category).map((value) => ({ value, label: KIND_LABELS[value] }));
  const takenColors = all
    .filter((candidate) => candidate.parent_id == null && candidate.kind === kind && candidate.id !== category?.id)
    .map((candidate) => candidate.color);
  const previewColor = level === "subcategory" ? (parent?.color ?? "") : color;

  // react-native-screens stretches a form sheet's scroll view over the whole sheet: header and Criar live inside it.
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="gap-5 p-4 pb-8"
      keyboardShouldPersistTaps="handled"
    >
      <SheetHeader title={category ? "Editar categoria" : "Nova categoria"} onClose={onClose} />
      {cofrinho ? null : (
        <Segmented
          options={LEVELS}
          value={level}
          onChange={(next) => form.setValue("level", next, { shouldValidate: form.formState.isSubmitted })}
        />
      )}

      <View className="gap-2">
        <SectionLabel>Nome</SectionLabel>
        <Controller
          control={form.control}
          name="name"
          render={({ field }) => (
            <Input
              testID="category-name"
              accessibilityLabel="Nome"
              value={field.value}
              onChangeText={field.onChange}
              maxLength={50}
              className="h-12 rounded-xl"
            />
          )}
        />
        <FieldError message={errors.name?.message} />
      </View>

      {level === "category" && kinds.length > 0 ? (
        <View className="gap-2">
          <SectionLabel>Tipo</SectionLabel>
          <Segmented options={kinds} value={kind} onChange={(next) => form.setValue("kind", next)} />
        </View>
      ) : null}

      {level === "subcategory" && !cofrinho ? (
        <View className="gap-2">
          <SectionLabel>Dentro de</SectionLabel>
          {categories.isPending ? <ActivityIndicator colorClassName="accent-brand" /> : null}
          <CategoryChips
            categories={parents}
            selectedId={parentId}
            onSelect={(next) => form.setValue("parentId", next, { shouldValidate: form.formState.isSubmitted })}
          />
          <FieldError message={errors.parentId?.message} />
        </View>
      ) : null}

      {level === "category" ? (
        <View className="gap-2">
          <SectionLabel>Cor</SectionLabel>
          <View className="flex-row flex-wrap gap-2">
            {CATEGORY_COLORS.map((swatch, index) => (
              <Toggle
                key={swatch}
                role="radio"
                accessibilityLabel={`Cor ${index + 1}`}
                pressed={color === swatch}
                disabled={takenColors.includes(swatch)}
                onPressedChange={() => form.setValue("color", swatch)}
                className={cn(
                  "h-11 w-11 rounded-full border-2 px-0",
                  color === swatch ? "border-brand bg-transparent" : "border-transparent",
                )}
              >
                <CategoryIcon size={32} icon="" color={swatch} />
              </Toggle>
            ))}
          </View>
        </View>
      ) : (
        parent && <Text className="text-body-md text-muted-foreground">{`Usa a cor de ${parent.name}`}</Text>
      )}

      <View className="gap-2">
        <SectionLabel>Ícone</SectionLabel>
        <View className="flex-row flex-wrap gap-2">
          {CATEGORY_ICON_NAMES.map((name) => (
            <Toggle
              key={name}
              role="radio"
              accessibilityLabel={`Ícone ${name}`}
              pressed={icon === name}
              onPressedChange={() => form.setValue("icon", name)}
              className={cn(
                "h-11 w-11 rounded-full border-2 px-0",
                icon === name ? "border-brand bg-transparent" : "border-transparent",
              )}
            >
              <CategoryIcon size={36} icon={name} color={icon === name ? previewColor : ""} />
            </Toggle>
          ))}
        </View>
      </View>

      <View className="gap-2">
        <FieldError message={submitError} />
        <Button className={PRIMARY} disabled={pending} onPress={() => onSubmit()}>
          {pending ? <ActivityIndicator colorClassName="accent-brand-foreground" /> : null}
          <Text className={PRIMARY_TEXT}>{category ? "Salvar" : "Criar"}</Text>
        </Button>
      </View>
    </ScrollView>
  );
};

/** The edit form-sheet route's body: the category of `id`, or loading, a retry, or gone. */
export const EditCategoryById = ({ id, onClose }: { id: string; onClose: () => void }) => {
  const categories = useCategories();
  const category = categories.data?.find((candidate) => candidate.id === id);
  if (category) return <EditCategorySheet category={category} onClose={onClose} />;
  if (categories.isPending)
    return (
      <ActivityIndicator accessibilityLabel="Carregando categoria" className="flex-1" colorClassName="accent-brand" />
    );
  if (categories.isError) return <ErrorState error={categories.error} onRetry={() => void categories.refetch()} />;
  return (
    <View className="flex-1 bg-background">
      <EmptyState
        icon={Tags}
        title="Categoria não encontrada"
        body="Ela pode ter sido excluída."
        action={{ label: "Fechar", onPress: onClose }}
      />
    </View>
  );
};
