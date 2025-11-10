import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

interface Participant {
  email: string;
  id: string;
}

interface Restriction {
  person1: string;
  person2: string;
}

interface Assignment {
  giver: Participant;
  receiver: Participant;
  dish: string;
}

interface ValidationStat {
  email: string;
  count: number;
  isValid: boolean;
}

interface DrawResult {
  assignments: Map<string, string>;
  validationStats: ValidationStat[];
  isValid: boolean;
}

function drawSecretSanta(
  participants: Participant[],
  restrictions: Restriction[]
): DrawResult | null {
  const n = participants.length;

  const canGiveTo = (giverId: string, receiverId: string): boolean => {
    if (giverId === receiverId) return false;

    const hasRestriction = restrictions.some(
      r =>
        (r.person1 === giverId && r.person2 === receiverId) ||
        (r.person2 === giverId && r.person1 === receiverId)
    );

    return !hasRestriction;
  };

  const tryAssignment = (
    index: number,
    assignments: Map<string, string>,
    availableReceivers: Set<string>
  ): boolean => {
    if (index === n) {
      return true;
    }

    const giver = participants[index];

    const shuffledReceivers = Array.from(availableReceivers).sort(
      () => Math.random() - 0.5
    );

    for (const receiverId of shuffledReceivers) {
      if (canGiveTo(giver.id, receiverId)) {
        assignments.set(giver.id, receiverId);
        availableReceivers.delete(receiverId);

        if (tryAssignment(index + 1, assignments, availableReceivers)) {
          return true;
        }

        assignments.delete(giver.id);
        availableReceivers.add(receiverId);
      }
    }

    return false;
  };

  for (let attempt = 0; attempt < 100; attempt++) {
    const assignments = new Map<string, string>();
    const availableReceivers = new Set(participants.map(p => p.id));

    const shuffledParticipants = [...participants].sort(
      () => Math.random() - 0.5
    );
    const originalParticipants = [...participants];
    participants.length = 0;
    participants.push(...shuffledParticipants);

    if (tryAssignment(0, assignments, availableReceivers)) {
      participants.length = 0;
      participants.push(...originalParticipants);

      const receiversCount = new Map<string, number>();
      participants.forEach(p => receiversCount.set(p.id, 0));

      assignments.forEach(receiverId => {
        const count = receiversCount.get(receiverId) || 0;
        receiversCount.set(receiverId, count + 1);
      });

      let isValid = true;
      const validationStats: Array<{
        email: string;
        count: number;
        isValid: boolean;
      }> = [];

      participants.forEach(p => {
        const count = receiversCount.get(p.id) || 0;
        validationStats.push({ email: p.email, count, isValid: count === 1 });
        if (count !== 1) isValid = false;
      });

      return { assignments, validationStats, isValid };
    }

    participants.length = 0;
    participants.push(...originalParticipants);
  }

  return null;
}

function assignDishes(
  participants: Participant[],
  dishes: string[]
): Map<string, string> {
  const dishAssignments = new Map<string, string>();

  if (dishes.length >= participants.length) {
    const shuffledDishes = [...dishes].sort(() => Math.random() - 0.5);
    participants.forEach((p, index) => {
      dishAssignments.set(p.id, shuffledDishes[index]);
    });
  } else {
    const dishesPerPerson = Math.ceil(participants.length / dishes.length);
    const expandedDishes: string[] = [];

    dishes.forEach(dish => {
      for (let i = 0; i < dishesPerPerson; i++) {
        expandedDishes.push(dish);
      }
    });

    const shuffledDishes = expandedDishes.sort(() => Math.random() - 0.5);
    participants.forEach((p, index) => {
      if (index < shuffledDishes.length) {
        dishAssignments.set(p.id, shuffledDishes[index]);
      }
    });
  }

  return dishAssignments;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { participants, restrictions, dishes } = body;

    if (!participants || participants.length < 3) {
      return NextResponse.json(
        { error: 'Potrzebujesz minimum 3 uczestników' },
        { status: 400 }
      );
    }

    if (!dishes || dishes.length === 0) {
      return NextResponse.json(
        { error: 'Dodaj przynajmniej jedną potrawę' },
        { status: 400 }
      );
    }

    const smtpConfig = {
      host: process.env.EMAIL_HOST,
      port: process.env.EMAIL_PORT,
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
      from: process.env.EMAIL_FROM
    };

    if (!smtpConfig.host || !smtpConfig.user || !smtpConfig.pass) {
      return NextResponse.json(
        { error: 'Brak konfiguracji SMTP w zmiennych środowiskowych' },
        { status: 500 }
      );
    }

    const secretSantaAssignments = drawSecretSanta(
      participants,
      restrictions || []
    );

    if (!secretSantaAssignments) {
      let errorMessage = 'Nie udało się wylosować z podanymi ograniczeniami.';

      if (
        participants.length === 3 &&
        restrictions &&
        restrictions.length > 0
      ) {
        errorMessage =
          'Dla 3 osób z ograniczeniami losowanie jest niemożliwe matematycznie. Dodaj więcej uczestników (minimum 4) lub usuń ograniczenia.';
      } else if (
        restrictions &&
        restrictions.length >= participants.length - 1
      ) {
        errorMessage =
          'Za dużo ograniczeń! Liczba ograniczeń powinna być mniejsza niż liczba uczestników.';
      } else {
        errorMessage =
          'Nie udało się wylosować z podanymi ograniczeniami. Spróbuj zmienić ograniczenia lub dodać więcej uczestników.';
      }

      return NextResponse.json({ error: errorMessage }, { status: 400 });
    }

    const dishAssignments = assignDishes(participants, dishes);

    const assignments: Assignment[] = participants.map((giver: Participant) => {
      const receiverId = secretSantaAssignments.assignments.get(giver.id)!;
      const receiver = participants.find(
        (p: Participant) => p.id === receiverId
      )!;
      const dish = dishAssignments.get(giver.id)!;

      return { giver, receiver, dish };
    });

    const transporter = nodemailer.createTransport({
      host: smtpConfig.host,
      port: parseInt(smtpConfig.port || '587'),
      secure: false,
      auth: {
        user: smtpConfig.user,
        pass: smtpConfig.pass
      }
    });

    const emailPromises = assignments.map(async assignment => {
      const mailOptions = {
        from: `"🎅 Tajny Mikołaj - Grupa Zosin" <${smtpConfig.from}>`,
        to: assignment.giver.email,
        subject: '🎄 Mikołajkowe losowanie 🎅',
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body {
                font-family: Arial, sans-serif;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                margin: 0;
                padding: 20px;
              }
              .container {
                max-width: 600px;
                margin: 0 auto;
                background: white;
                border-radius: 20px;
                padding: 40px;
                box-shadow: 0 10px 40px rgba(0,0,0,0.2);
              }
              .header {
                text-align: center;
                margin-bottom: 30px;
              }
              .header h1 {
                color: #c41e3a;
                font-size: 32px;
                margin: 0;
              }
              .snowflake {
                font-size: 40px;
                margin: 10px;
              }
              .content {
                background: #f8f9fa;
                border-radius: 15px;
                padding: 30px;
                margin: 20px 0;
              }
              .label {
                color: #666;
                font-size: 14px;
                text-transform: uppercase;
                letter-spacing: 1px;
                margin-bottom: 10px;
              }
              .value {
                color: #2d3748;
                font-size: 24px;
                font-weight: bold;
                margin-bottom: 20px;
                padding: 15px;
                background: white;
                border-radius: 10px;
                border-left: 5px solid #c41e3a;
              }
              .dish {
                border-left-color: #165b33;
              }
              .footer {
                text-align: center;
                color: #666;
                margin-top: 30px;
                font-size: 14px;
              }
              .emoji {
                font-size: 50px;
                text-align: center;
                margin: 20px 0;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <div class="snowflake">🍺 🎅 🍺</div>
                <p style="color: #666; font-size: 18px; font-weight: bold;">⭐ Grupa Zosin mikołajkowy zawrót głowy ⭐</p>
              </div>

              <div class="emoji">🎁</div>

              <div class="content">
                <div class="label">👤 Wylosowałeś/aś:</div>
                <div class="value">${assignment.receiver.email}</div>

                <div class="label">🍽️ Twoja potrawa wigilijna:</div>
                <div class="value dish">${assignment.dish}</div>
              </div>

              <div style="background: #ffe6e6; border-radius: 15px; padding: 25px; margin: 20px 0; border: 3px solid #ff4444;">
                <div style="font-size: 24px; font-weight: bold; color: #c41e3a; margin-bottom: 15px;">
                  🚨 WAŻNE INFORMACJE! 🚨
                </div>
                <ul style="margin: 10px 0; padding-left: 20px; font-size: 16px; line-height: 1.8;">
                  <li><strong>💰 SKŁADKA:</strong> Do <span style="color: #c41e3a; font-weight: bold;">75 zł</span> na prezent!</li>
                  <li><strong>🤫 TAJEMNICA:</strong> Nie zdradzaj kogo wylosowałeś/aś!</li>
                  <li><strong>🍴 POTRAWA:</strong> Przygotuj swoją potrawę wigilijną!</li>
                  <li><strong>🎁 PREZENT:</strong> Kup prezent dla wylosowanej osoby!</li>
                </ul>
              </div>

              <div class="footer">
                <p style="font-size: 20px; font-weight: bold;">mocna wigilia bedzie</p>
              </div>
            </div>
          </body>
          </html>
        `
      };

      await transporter.sendMail(mailOptions);
    });

    await Promise.all(emailPromises);

    const assignmentDetails = assignments.map(a => ({
      giver: a.giver.email,
      receiver: a.receiver.email,
      dish: a.dish
    }));

    return NextResponse.json({
      message: `Wysłano ${assignments.length} maili! 🎉 Sprawdźcie skrzynki pocztowe!`,
      success: true,
      assignments: assignmentDetails,
      validationStats: secretSantaAssignments.validationStats,
      allValid: secretSantaAssignments.isValid
    });
  } catch (error) {
    console.error('Błąd:', error);
    return NextResponse.json(
      {
        error:
          'Wystąpił błąd podczas wysyłania maili: ' + (error as Error).message
      },
      { status: 500 }
    );
  }
}
