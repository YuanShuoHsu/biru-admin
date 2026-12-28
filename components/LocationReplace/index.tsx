"use client";

import { useEffect } from "react";

interface LocationReplaceProps {
  href: string;
}

const LocationReplace = ({ href }: LocationReplaceProps) => {
  useEffect(() => {
    window.location.replace(href);
  }, [href]);

  return null;
};

export default LocationReplace;
