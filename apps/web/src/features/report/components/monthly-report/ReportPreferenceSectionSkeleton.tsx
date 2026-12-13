import { Skeleton } from '@/shared/ui/skeleton';

/** 취향 카드 앞면과 하단 버튼의 자리를 유지합니다. */
export default function ReportPreferenceSectionSkeleton() {
  return (
    <div aria-hidden="true" className="mt-4.5 flex flex-col items-center">
      <div className="relative h-93.75 w-69 max-w-full overflow-hidden rounded-15 bg-neutral-100">
        <Skeleton className="absolute top-11.25 left-1/2 h-8 w-36 -translate-x-1/2" />
        <Skeleton className="absolute top-18.5 left-1/2 size-62.5 max-w-[91%] -translate-x-1/2 rounded-full" />
        <div className="absolute inset-x-0 bottom-4.5 flex justify-center gap-1.5">
          <Skeleton className="h-8 w-16 rounded-full" />
          <Skeleton className="h-8 w-16 rounded-full" />
          <Skeleton className="h-8 w-16 rounded-full" />
        </div>
      </div>
      <div className="mt-6.25 flex items-center gap-3.75">
        <Skeleton className="h-9.25 w-40 rounded-full" />
        <Skeleton className="size-10 rounded-full" />
      </div>
    </div>
  );
}
