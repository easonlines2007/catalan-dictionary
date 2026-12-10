import { DictionaryApp } from "./dictionary-app";
import { entranceBootstrap } from "./phone-entrance";

export default function Home() {
  return (
    <>
      <script id="phone-entrance" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: entranceBootstrap }} />
      <DictionaryApp />
    </>
  );
}

