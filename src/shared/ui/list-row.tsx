import { Clock } from "lucide-react-native";
import type { ReactNode } from "react";
import { getTokens, ListItem, Text, XStack } from "tamagui";

import { CategoryIcon } from "./category-icon";

type ListRowProps = {
  icon: string;
  color: string;
  title: string;
  caption?: string;
  trailing?: ReactNode;
  muted?: boolean;
  tint?: "overdue";
  testID?: string;
};

// ListItem clones `iconAfter` with icon size/color props; this wrapper keeps them off the trailing node.
const Trailing = ({ children }: { children: ReactNode }) => <>{children}</>;

/** Category icon + title + caption + trailing; `muted` for what has not happened yet, `tint` for overdue. */
export const ListRow = ({ icon, color, title, caption, trailing, muted, tint, testID }: ListRowProps) => (
  <ListItem
    testID={testID}
    minH={44}
    px={16}
    py={8}
    gap={12}
    bg={tint ? "expenseSoft" : "transparent"}
    icon={<CategoryIcon size={40} icon={icon} color={color} />}
    title={
      <Text numberOfLines={2} fontSize={16} lineHeight="24px" color={muted ? "mutedForeground" : "foreground"}>
        {title}
      </Text>
    }
    subTitle={
      caption ? (
        <XStack items="center" gap={4}>
          {tint ? <Clock testID="overdue-clock" size={12} color={getTokens().color.expenseText.val} /> : null}
          <Text fontSize={12} lineHeight="16px" color={tint ? "expenseText" : "mutedForeground"}>
            {caption}
          </Text>
        </XStack>
      ) : undefined
    }
    iconAfter={trailing ? <Trailing>{trailing}</Trailing> : undefined}
  />
);
