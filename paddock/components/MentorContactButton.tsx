import React from "react";

export const CLUB_WHATSAPP = "+8801975376114";

interface MentorContactButtonProps {
  mentorName: string;
  whatsappNumber?: string;
  isMentor: boolean;
}

export function MentorContactButton({
  mentorName,
  whatsappNumber = CLUB_WHATSAPP,
  isMentor,
}: MentorContactButtonProps) {
  const cleanNumber = whatsappNumber.replace(/[^0-9]/g, "");
  const text = encodeURIComponent(
    isMentor
      ? `Hello BMCA, I would like to book a coaching session with mentor ${mentorName}.`
      : `Hello ${mentorName}, I found your profile on the BMCA Paddock.`
  );

  return (
    <a
      href={`https://wa.me/${cleanNumber}?text=${text}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg shadow-md transition-colors"
    >
      <span>{isMentor ? "Contact Mentor on WhatsApp" : "Message on WhatsApp"}</span>
    </a>
  );
}
