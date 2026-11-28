import { ProfileImageSelector, useProfileEditor } from '@/features/my-page';
import PageHeader from '@/shared/layout/page-header';
import { ANALYTICS_SCREEN_NAMES } from '@/shared/lib/analytics';
import { useAnalyticsScreen } from '@/shared/lib/analytics/screen/useAnalyticsScreen';
import { Button } from '@/shared/ui/button';
import { UnsavedChangesDialog } from '@/shared/ui/dialog';
import { StateView } from '@/shared/ui/state-view';

/** 프로필 수정 페이지입니다. */
export default function MyProfileEditPage() {
  useAnalyticsScreen(ANALYTICS_SCREEN_NAMES.profileEdit);
  const {
    account,
    accountQuery,
    canSave,
    handleBack,
    handleContinueEditing,
    handleDiscardChanges,
    handleSave,
    isCancelDialogOpen,
    isSaving,
    isSaveError,
    nickname,
    nicknameErrorMessage,
    profileImageCode,
    setNickname,
    setProfileImageCode,
    showNicknameError,
  } = useProfileEditor();

  if (accountQuery.isError || (!accountQuery.isPending && !account)) {
    return (
      <main className="min-h-screen-safe-bottom">
        <StateView
          variant="error"
          headingAs="h1"
          title="계정 정보를 불러오지 못했어요"
          description="잠시 후 다시 시도해주세요."
          actionLabel="다시 불러오기"
          onAction={() => void accountQuery.refetch()}
          className="pt-30"
        />
      </main>
    );
  }

  if (accountQuery.isPending || !account) {
    return <main className="min-h-screen-safe-bottom" aria-label="계정 정보 불러오는 중" />;
  }

  return (
    <main className="min-h-screen-safe-bottom flex flex-col overflow-y-auto pb-page-bottom">
      <PageHeader onBack={handleBack} />

      <ProfileImageSelector selectedCode={profileImageCode} onSelect={setProfileImageCode} />

      <div className="pt-8">
        <label htmlFor="profile-nickname" className="text-body-02-semibold text-neutral-700">
          이름
        </label>
        <input
          id="profile-nickname"
          type="text"
          value={nickname}
          autoComplete="nickname"
          onChange={(event) => setNickname(event.target.value)}
          aria-invalid={showNicknameError}
          aria-describedby={showNicknameError ? 'nickname-error' : undefined}
          className={`mt-2 h-13 w-full rounded-08 border px-4 text-body-01-regular text-neutral-700 outline-none placeholder:text-neutral-400 ${showNicknameError ? 'border-red focus:border-red' : 'border-neutral-300 focus:border-primary-500'}`}
        />
        {showNicknameError && (
          <p id="nickname-error" role="alert" className="mt-2 text-label-01-medium text-red">
            {nicknameErrorMessage}
          </p>
        )}
        {isSaveError && (
          <p role="alert" className="mt-2 text-label-01-medium text-red">
            저장하지 못했어요. 잠시 후 다시 시도해주세요.
          </p>
        )}
      </div>

      <div className="mt-auto pt-8">
        <Button
          type="button"
          disabled={!canSave}
          isLoading={isSaving}
          onClick={handleSave}
          className="h-14 rounded-full"
        >
          저장하기
        </Button>
      </div>

      {isCancelDialogOpen && (
        <UnsavedChangesDialog
          title="수정을 그만할까요?"
          description="지금까지 수정한 내용은 저장되지 않아요"
          exitLabel="그만하기"
          continueLabel="계속 수정하기"
          onExit={handleDiscardChanges}
          onContinue={handleContinueEditing}
        />
      )}
    </main>
  );
}
