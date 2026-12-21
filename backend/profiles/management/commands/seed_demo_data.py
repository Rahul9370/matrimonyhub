import io
from datetime import date

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from django.utils import timezone
from PIL import Image, ImageDraw, ImageFont

from accounts.models import User
from preferences.models import PartnerPreference
from profiles.models import MatrimonialProfile, ProfilePhoto


def _generate_synthetic_avatar(initials: str, bg_color: tuple[int, int, int], accent: tuple[int, int, int]) -> ContentFile:
    img = Image.new("RGB", (480, 560), color=bg_color)
    draw = ImageDraw.Draw(img)
    # Subtle decorative arch & monogram
    draw.ellipse([90, 90, 390, 390], fill=accent)
    draw.ellipse([110, 110, 370, 370], outline=(255, 250, 240), width=4)
    font = ImageFont.load_default()
    draw.text((210, 225), initials, fill=(255, 250, 240), font=font)
    draw.text((145, 440), "SYNTHETIC DEMO PROFILE", fill=(255, 245, 230), font=font)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return ContentFile(buf.read(), name=f"demo_{initials.lower()}.png")


SYNTHETIC_PROFILES = [
    {
        "email": "aarav.demo@matrimonyhub.example",
        "mobile_number": "+919000000101",
        "full_name": "Aarav Deshmukh",
        "dob": date(1996, 5, 14),
        "gender": "MALE",
        "profile_for": "SELF",
        "headline": "Senior Product Engineer who enjoys classical music, trekking, and quiet family dinners",
        "about_me": "Raised in Pune in a close-knit family. I value honesty, mutual respect, curiosity, and balancing career ambition with warm family traditions.",
        "height_cm": 176,
        "mother_tongue": "Marathi",
        "religion": "Hindu",
        "community": "Deshastha",
        "show_community_details": True,
        "highest_education": "M.Tech Computer Science",
        "education_details": "IIT Bombay",
        "occupation": "Software Architect",
        "employer_name": "CloudScale Systems",
        "annual_income_range": "25-35 LPA",
        "city": "Bengaluru",
        "state": "Karnataka",
        "diet": "VEGETARIAN",
        "hobbies": "Carnatic flute, Sahyadri trekking, filter coffee, reading history",
        "father_occupation": "Retired Civil Engineer",
        "mother_occupation": "High School Principal",
        "family_type": "NUCLEAR",
        "family_values": "MODERATE",
        "family_location": "Pune, Maharashtra",
        "bg": (124, 29, 61),
        "accent": (175, 58, 92),
    },
    {
        "email": "ananya.demo@matrimonyhub.example",
        "mobile_number": "+919000000102",
        "full_name": "Ananya Iyer",
        "dob": date(1998, 8, 22),
        "gender": "FEMALE",
        "profile_for": "SELF",
        "headline": "Architect & Urban Designer passionate about sustainable homes and classical dance",
        "about_me": "Cheerful, grounded, and family-oriented architect based in Bengaluru. Looking for an empathetic partner who values thoughtful conversations and shared growth.",
        "height_cm": 164,
        "mother_tongue": "Tamil",
        "religion": "Hindu",
        "community": "Iyer",
        "show_community_details": True,
        "highest_education": "M.Arch Urban Design",
        "education_details": "SPA Delhi",
        "occupation": "Senior Architect",
        "employer_name": "Studio Vastu Craft",
        "annual_income_range": "18-25 LPA",
        "city": "Bengaluru",
        "state": "Karnataka",
        "diet": "VEGETARIAN",
        "hobbies": "Bharatanatyam, botanical sketching, heritage walks, baking",
        "father_occupation": "Chartered Accountant",
        "mother_occupation": "Classical Vocalist",
        "family_type": "NUCLEAR",
        "family_values": "MODERATE",
        "family_location": "Chennai, Tamil Nadu",
        "bg": (156, 89, 25),
        "accent": (200, 138, 46),
    },
    {
        "email": "rohan.demo@matrimonyhub.example",
        "mobile_number": "+919000000103",
        "full_name": "Rohan Malhotra",
        "dob": date(1995, 2, 11),
        "gender": "MALE",
        "profile_for": "SON",
        "headline": "Pediatric Resident & amateur marathoner seeking a kind, educated partner",
        "about_me": "Dedicated to healthcare and community service. Enjoy weekend running clubs, cooking North Indian meals, and travelling across Himachal.",
        "height_cm": 180,
        "mother_tongue": "Punjabi",
        "religion": "Hindu",
        "community": "Khatri",
        "show_community_details": False,
        "highest_education": "MD Pediatrics",
        "education_details": "AIIMS New Delhi",
        "occupation": "Doctor / Pediatrician",
        "employer_name": "City Care Hospital",
        "annual_income_range": "25-35 LPA",
        "city": "New Delhi",
        "state": "Delhi",
        "diet": "EGGETARIAN",
        "hobbies": "Long-distance running, photography, cooking",
        "father_occupation": "Bank Executive",
        "mother_occupation": "Homemaker",
        "family_type": "JOINT",
        "family_values": "TRADITIONAL",
        "family_location": "New Delhi",
        "bg": (38, 70, 83),
        "accent": (42, 157, 143),
    },
    {
        "email": "meera.demo@matrimonyhub.example",
        "mobile_number": "+919000000104",
        "full_name": "Meera Nair",
        "dob": date(1997, 11, 3),
        "gender": "FEMALE",
        "profile_for": "DAUGHTER",
        "headline": "Data Scientist who loves literature, coastal cuisine, and weekend pottery",
        "about_me": "Warm and analytical person living in Mumbai. Enjoys building meaningful friendships, reading Malayalam & English fiction, and visiting family in Kochi.",
        "height_cm": 162,
        "mother_tongue": "Malayalam",
        "religion": "Hindu",
        "community": "Nair",
        "show_community_details": True,
        "highest_education": "M.Sc Data Science",
        "education_details": "CMI Chennai",
        "occupation": "Lead Data Scientist",
        "employer_name": "FinSight Analytics",
        "annual_income_range": "25-35 LPA",
        "city": "Mumbai",
        "state": "Maharashtra",
        "diet": "NON_VEGETARIAN",
        "hobbies": "Pottery, reading, Carnatic music, ocean swimming",
        "father_occupation": "Marine Engineer",
        "mother_occupation": "University Professor",
        "family_type": "NUCLEAR",
        "family_values": "LIBERAL",
        "family_location": "Kochi, Kerala",
        "bg": (92, 45, 112),
        "accent": (144, 78, 168),
    },
    {
        "email": "kabir.demo@matrimonyhub.example",
        "mobile_number": "+919000000105",
        "full_name": "Kabir Sen",
        "dob": date(1994, 7, 19),
        "gender": "MALE",
        "profile_for": "SELF",
        "headline": "Investment Analyst & chess enthusiast rooted in Bengali culture",
        "about_me": "Thoughtful, calm, and family-conscious. Love Rabindra Sangeet, artisanal tea, and exploring historic architecture.",
        "height_cm": 174,
        "mother_tongue": "Bengali",
        "religion": "Hindu",
        "community": "Kayastha",
        "show_community_details": True,
        "highest_education": "MBA Finance",
        "education_details": "IIM Calcutta",
        "occupation": "Investment Analyst",
        "employer_name": "Horizon Wealth",
        "annual_income_range": "35+ LPA",
        "city": "Kolkata",
        "state": "West Bengal",
        "diet": "NON_VEGETARIAN",
        "hobbies": "Chess, theatre, Rabindra Sangeet, culinary travel",
        "father_occupation": "Senior Advocate",
        "mother_occupation": "Pediatrician",
        "family_type": "NUCLEAR",
        "family_values": "MODERATE",
        "family_location": "Kolkata, West Bengal",
        "bg": (45, 90, 68),
        "accent": (82, 148, 114),
    },
    {
        "email": "priya.demo@matrimonyhub.example",
        "mobile_number": "+919000000106",
        "full_name": "Priya Kulkarni",
        "dob": date(1999, 1, 28),
        "gender": "FEMALE",
        "profile_for": "SELF",
        "headline": "Product Manager in Pune with a love for trekking, reading, and classical violin",
        "about_me": "Optimistic, communicative, and rooted in modern family values. Looking for an understanding, cheerful partner for a lifelong journey.",
        "height_cm": 166,
        "mother_tongue": "Marathi",
        "religion": "Hindu",
        "community": "Kokanastha",
        "show_community_details": False,
        "highest_education": "B.Tech + MBA",
        "education_details": "COEP Pune & XLRI",
        "occupation": "Product Manager",
        "employer_name": "Sahyadri Tech",
        "annual_income_range": "18-25 LPA",
        "city": "Pune",
        "state": "Maharashtra",
        "diet": "VEGETARIAN",
        "hobbies": "Violin, trekking, board games, journaling",
        "father_occupation": "Business Owner",
        "mother_occupation": "Interior Designer",
        "family_type": "NUCLEAR",
        "family_values": "MODERATE",
        "family_location": "Pune, Maharashtra",
        "bg": (140, 47, 57),
        "accent": (188, 71, 73),
    },
]


class Command(BaseCommand):
    help = "Seeds synthetic demonstration users, matrimonial profiles, and partner preferences."

    def handle(self, *args, **options):
        admin_email = "admin@matrimonyhub.example"
        if not User.objects.filter(email=admin_email).exists():
            User.objects.create_superuser(
                email=admin_email,
                mobile_number="+919000000001",
                password="AdminDemoPass!2026",
                full_name="MatrimonyHub Moderator",
                date_of_birth=date(1988, 4, 10),
                gender="OTHER",
                profile_for="OTHER",
                terms_accepted_at=timezone.now(),
            )
            self.stdout.write(self.style.SUCCESS(f"Created synthetic admin: {admin_email}"))

        for entry in SYNTHETIC_PROFILES:
            user, created = User.objects.get_or_create(
                email=entry["email"],
                defaults={
                    "mobile_number": entry["mobile_number"],
                    "full_name": entry["full_name"],
                    "date_of_birth": entry["dob"],
                    "gender": entry["gender"],
                    "profile_for": entry["profile_for"],
                    "role": User.Role.USER,
                    "account_status": User.AccountStatus.ACTIVE,
                    "terms_accepted_at": timezone.now(),
                },
            )
            if created:
                user.set_password("DemoUserPass!2026")
                user.save()

            profile, _ = MatrimonialProfile.objects.update_or_create(
                user=user,
                defaults={
                    "headline": entry["headline"],
                    "about_me": entry["about_me"],
                    "height_cm": entry["height_cm"],
                    "mother_tongue": entry["mother_tongue"],
                    "religion": entry["religion"],
                    "community": entry["community"],
                    "show_community_details": entry["show_community_details"],
                    "highest_education": entry["highest_education"],
                    "education_details": entry["education_details"],
                    "occupation": entry["occupation"],
                    "employer_name": entry["employer_name"],
                    "annual_income_range": entry["annual_income_range"],
                    "city": entry["city"],
                    "state": entry["state"],
                    "country": "India",
                    "diet": entry["diet"],
                    "hobbies": entry["hobbies"],
                    "father_occupation": entry["father_occupation"],
                    "mother_occupation": entry["mother_occupation"],
                    "family_type": entry["family_type"],
                    "family_values": entry["family_values"],
                    "family_location": entry["family_location"],
                    "profile_visibility": MatrimonialProfile.ProfileVisibility.REGISTERED_USERS,
                    "photo_visibility": MatrimonialProfile.PhotoVisibility.REGISTERED_USERS,
                    "contact_visibility": MatrimonialProfile.ContactVisibility.ACCEPTED_INTERESTS,
                    "moderation_status": MatrimonialProfile.ModerationStatus.APPROVED,
                    "is_published": True,
                },
            )

            if not profile.photos.exists():
                initials = "".join(part[0] for part in entry["full_name"].split()[:2]).upper()
                avatar = _generate_synthetic_avatar(initials, entry["bg"], entry["accent"])
                ProfilePhoto.objects.create(
                    profile=profile,
                    image=avatar,
                    is_primary=True,
                    moderation_status=ProfilePhoto.ModerationStatus.APPROVED,
                )

            PartnerPreference.objects.update_or_create(
                user=user,
                defaults={
                    "min_age": 24,
                    "max_age": 33,
                    "min_height_cm": 155,
                    "max_height_cm": 188,
                    "preferred_locations": ["Bengaluru", "Pune", "Mumbai", "New Delhi"],
                    "preferred_educations": ["B.Tech", "M.Tech", "MBA", "M.Arch", "M.Sc", "MD"],
                    "preferred_occupations": ["Architect", "Engineer", "Product", "Data Scientist", "Doctor"],
                    "preferred_diets": ["VEGETARIAN", "EGGETARIAN"],
                },
            )

        self.stdout.write(self.style.SUCCESS("Synthetic MatrimonyHub demo data seeded successfully."))
