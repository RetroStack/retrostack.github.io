import React from "react";

export function Led({
  on,
  color = "#ff2222",
  offColor = "#440000",
}: {
  on: boolean;
  color?: string;
  offColor?: string;
}) {
  return (
    <div
      style={{
        width: 10,
        height: 10,
        borderRadius: "50%",
        background: on ? color : offColor,
        boxShadow: on ? `0 0 4px ${color}` : "none",
        display: "inline-block",
        margin: "0 2px",
      }}
    />
  );
}
