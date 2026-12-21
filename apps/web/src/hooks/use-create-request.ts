import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";

/** Counts the `?create=true` requests, including those made while the page is already open. */
export function useCreateRequest(requested: boolean) {
  const navigate = useNavigate();
  const [count, setCount] = useState(requested ? 1 : 0);
  const [previous, setPrevious] = useState(requested);

  if (requested !== previous) {
    setPrevious(requested);
    if (requested) setCount(count + 1);
  }

  useEffect(() => {
    if (requested)
      navigate({ to: ".", search: (prev) => ({ ...prev, create: undefined }), replace: true });
  }, [requested, navigate]);

  return count;
}
