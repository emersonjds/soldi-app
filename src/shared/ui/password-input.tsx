import { Eye, EyeOff } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "./button";
import { Icon } from "./icon";
import { Input } from "./input";

/** Secure text field with the eye button that shows or hides what was typed. */
export const PasswordInput = (props: Omit<React.ComponentProps<typeof Input>, "secureTextEntry">) => {
  const [visible, setVisible] = useState(false);
  return (
    <View className="justify-center">
      <Input
        autoCapitalize="none"
        autoCorrect={false}
        className="h-12 rounded-xl pr-14"
        {...props}
        secureTextEntry={!visible}
      />
      <Button
        variant="ghost"
        size="icon"
        accessibilityLabel={visible ? "Ocultar senha" : "Mostrar senha"}
        className="absolute right-0 h-12 w-12"
        onPress={() => setVisible(!visible)}
      >
        <Icon as={visible ? EyeOff : Eye} size={22} className="text-muted-foreground" />
      </Button>
    </View>
  );
};
