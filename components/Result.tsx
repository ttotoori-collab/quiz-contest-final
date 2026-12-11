// 결과 안내(result 표지). 화면마다 1개만 둔다.
export default function Result({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p className="result" data-testid="result" role="status">
      {message}
    </p>
  );
}
