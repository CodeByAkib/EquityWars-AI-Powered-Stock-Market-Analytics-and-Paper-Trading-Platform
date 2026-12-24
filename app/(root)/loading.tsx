import BrandLoader from '@/components/BrandLoader';

export default function RootLoading() {
  return (
    <div className="min-h-[65vh] w-full flex items-center justify-center">
      <BrandLoader size="lg" label="Loading..." />
    </div>
  );
}
