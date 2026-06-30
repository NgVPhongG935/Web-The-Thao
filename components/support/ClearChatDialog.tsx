"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function ClearChatDialog({
  open,
  onOpenChange,
  onDelete,
  onCloseOnly,
  showCloseOnly = true,
  deleting = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: () => void | Promise<void>;
  onCloseOnly?: () => void;
  showCloseOnly?: boolean;
  deleting?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Xóa cuộc trò chuyện?</DialogTitle>
          <DialogDescription>
            Toàn bộ tin nhắn sẽ bị xóa vĩnh viễn trên hệ thống — nhân viên cũng không
            xem lại được. Hành động này không thể hoàn tác.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={deleting}
            onClick={() => onOpenChange(false)}
          >
            Hủy
          </Button>
          {showCloseOnly && onCloseOnly && (
            <Button
              type="button"
              variant="secondary"
              disabled={deleting}
              onClick={() => {
                onCloseOnly();
                onOpenChange(false);
              }}
            >
              Chỉ đóng
            </Button>
          )}
          <Button
            type="button"
            variant="destructive"
            disabled={deleting}
            onClick={() => void onDelete()}
          >
            {deleting ? "Đang xóa..." : showCloseOnly ? "Xóa và đóng" : "Xóa cuộc trò chuyện"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
