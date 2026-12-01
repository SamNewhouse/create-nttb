import { FC, memo } from "react";

interface Props {
  className?: string;
}

const SamNewhouseLogo: FC<Props> = ({ className }) => {
  return (
    <svg
      className={`size-9 ${className ? " " + className : ""}`}
      viewBox="0 0 64 64"
      aria-hidden="true"
    >
      <path
        d="M29.500 3.443 L29.500 21.000 L18.500 21.000 L18.500 27.000 L29.500 27.000 L29.500 60.557 L6.019 47.000 L6.019 43.000 L17.019 43.000 L17.019 37.000 L6.019 37.000 L6.019 17.000 Z M34.500 3.443 L44.938 9.470 L50.000 39.000 L50.000 12.392 L57.981 17.000 L57.981 47.000 L45.961 53.940 L41.000 25.000 L41.000 56.804 L34.500 60.557 Z"
        fill="currentColor"
      ></path>
    </svg>
  );
};

export default memo<Props>(SamNewhouseLogo);
