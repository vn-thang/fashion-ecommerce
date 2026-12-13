const prisma = require('../../config/database');

const aiRepository = {
  getMetricsLogs: async ({ from, to }) =>
    prisma.aiActivityLog.findMany({
      where: {
        createdAt: {
          gte: from,
          lte: to
        }
      },
      select: {
        action: true,
        metadata: true,
        createdAt: true
      },
      orderBy: { createdAt: 'desc' }
    }),

  findAdminConversations: async ({ skip, take, search }) => {
    const where = search
      ? {
          OR: [
            {
              title: {
                contains: search,
                mode: 'insensitive'
              }
            },
            {
              user: {
                is: {
                  fullName: {
                    contains: search,
                    mode: 'insensitive'
                  }
                }
              }
            }
          ]
        }
      : {};

    const [items, total] = await prisma.$transaction([
      prisma.aiConversation.findMany({
        where,
        orderBy: [
          {
            lastMessageAt: {
              sort: 'desc',
              nulls: 'last'
            }
          },
          { createdAt: 'desc' }
        ],
        skip,
        take,
        select: {
          id: true,
          title: true,
          createdAt: true,
          lastMessageAt: true,
          user: {
            select: { fullName: true }
          },
          _count: {
            select: { messages: true }
          }
        }
      }),
      prisma.aiConversation.count({ where })
    ]);

    return { items, total };
  },

  findAdminConversationById: (conversationId, take) =>
    prisma.aiConversation.findUnique({
      where: { id: conversationId },
      select: {
        id: true,
        title: true,
        createdAt: true,
        lastMessageAt: true,
        user: {
          select: { fullName: true }
        },
        messages: {
          orderBy: [
            { createdAt: 'desc' },
            { id: 'desc' }
          ],
          take,
          select: {
            id: true,
            role: true,
            content: true,
            status: true,
            createdAt: true,
            feedback: {
              select: {
                rating: true,
                comment: true,
                createdAt: true
              }
            }
          }
        }
      }
    }).then(conversation =>
      conversation
        ? {
            ...conversation,
            messages: conversation.messages.reverse()
          }
        : null
    ),

  getAiUsageCostSince: async start =>
    prisma.aiActivityLog.findMany({
      where: {
        action: 'MESSAGE_COMPLETED',
        createdAt: { gte: start }
      },
      select: { metadata: true }
    }),

  findPrivacyDataByUserId: async userId =>
    prisma.aiConversation.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
          include: {
            feedback: true
          }
        },
        activityLogs: {
          orderBy: { createdAt: 'asc' }
        }
      }
    }),

  deleteAiDataByUserId: userId =>
    prisma.aiConversation.deleteMany({
      where: { userId }
    }),

  deleteOldAiData: cutoff =>
    prisma.aiConversation.deleteMany({
      where: {
        createdAt: { lt: cutoff }
      }
    }),
  findLatestConversationByUserId: userId =>
    prisma.aiConversation.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    }),

  createConversation: userId =>
    prisma.aiConversation.create({
      data: { userId }
    }),

  findConversationByIdAndUserId: (conversationId, userId) =>
    prisma.aiConversation.findFirst({
      where: {
        id: conversationId,
        userId
      }
    }),

  findMessagesByConversationId: (conversationId, take) =>
    prisma.aiMessage.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take,
      include: {
        feedback: {
          select: {
            rating: true,
            comment: true,
            createdAt: true
          }
        }
      }
    }).then(messages => messages.reverse()),

  findRecentSentMessagesByConversationId: (conversationId, take) =>
    prisma.aiMessage.findMany({
      where: {
        conversationId,
        status: 'SENT'
      },
      orderBy: [
        { createdAt: 'desc' },
        { id: 'desc' }
      ],
      take
    }).then(messages => messages.reverse()),

  findAssistantMessageByIdAndConversationId: (
    messageId,
    conversationId
  ) =>
    prisma.aiMessage.findFirst({
      where: {
        id: messageId,
        conversationId,
        role: 'ASSISTANT',
        status: 'SENT'
      },
      include: {
        feedback: {
          select: {
            rating: true,
            comment: true,
            createdAt: true
          }
        }
      }
    }),

  findRecentSentMessages: ({ conversationId, before, take }) =>
    prisma.aiMessage.findMany({
      where: {
        conversationId,
        status: 'SENT',
        createdAt: { lt: before }
      },
      orderBy: { createdAt: 'desc' },
      take
    }).then(messages => messages.reverse()),

  findRelevantUserMessages: ({
    userId,
    terms,
    excludeConversationId,
    take
  }) =>
    prisma.aiMessage.findMany({
      where: {
        role: 'USER',
        status: 'SENT',
        conversation: {
          userId,
          ...(excludeConversationId && {
            id: { not: excludeConversationId }
          })
        },
        OR: terms.map(term => ({
          content: {
            contains: term,
            mode: 'insensitive'
          }
        }))
      },
      orderBy: { createdAt: 'desc' },
      take,
      select: {
        id: true,
        conversationId: true,
        content: true,
        createdAt: true
      }
    }),

  findRelevantMessageContext: async ({
    conversationId,
    messageId
  }) => {
    const target = await prisma.aiMessage.findFirst({
      where: {
        id: messageId,
        conversationId,
        status: 'SENT'
      }
    });

    if (!target) return [];

    const [previousMessages, nextMessages] = await Promise.all([
      prisma.aiMessage.findMany({
        where: {
          conversationId,
          status: 'SENT',
          createdAt: { lt: target.createdAt }
        },
        orderBy: { createdAt: 'desc' },
        take: 2
      }),
      prisma.aiMessage.findMany({
        where: {
          conversationId,
          status: 'SENT',
          createdAt: { gt: target.createdAt }
        },
        orderBy: { createdAt: 'asc' },
        take: 2
      })
    ]);

    return [...previousMessages.reverse(), target, ...nextMessages];
  },

  countSentMessages: conversationId =>
    prisma.aiMessage.count({
      where: {
        conversationId,
        status: 'SENT'
      }
    }),

  findSentMessagesAfterOffset: ({
    conversationId,
    skip,
    take
  }) =>
    prisma.aiMessage.findMany({
      where: {
        conversationId,
        status: 'SENT'
      },
      orderBy: { createdAt: 'asc' },
      skip,
      take
    }),

  updateConversationSummary: ({ conversationId, summary, messageCount }) =>
    prisma.aiConversation.update({
      where: { id: conversationId },
      data: {
        summary,
        summaryMessageCount: messageCount
      }
    }),

  createActivityLog: ({
    userId,
    conversationId,
    messageId,
    action,
    metadata
  }) =>
    prisma.aiActivityLog.create({
      data: {
        userId,
        conversationId,
        messageId,
        action,
        metadata
      }
    }),

  createPendingUserMessage: async ({ conversationId, content }) => {
    const now = new Date();

    return prisma.$transaction(async tx => {
      const message = await tx.aiMessage.create({
        data: {
          conversationId,
          role: 'USER',
          content,
          status: 'PENDING'
        }
      });

      await tx.aiConversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: now }
      });

      await tx.aiConversation.updateMany({
        where: {
          id: conversationId,
          title: null
        },
        data: { title: content.slice(0, 120) }
      });

      return message;
    });
  },

  completeAssistantTurn: async ({
    userMessageId,
    conversationId,
    content,
    products,
    sources,
    userId,
    metadata
  }) => {
    const now = new Date();

    return prisma.$transaction(async tx => {
      await tx.aiMessage.update({
        where: { id: userMessageId },
        data: { status: 'SENT' }
      });

      const assistantMessage = await tx.aiMessage.create({
        data: {
          conversationId,
          role: 'ASSISTANT',
          content,
          ...(products.length > 0 && { products }),
          ...(sources.length > 0 && { sources })
        }
      });

      await tx.aiActivityLog.create({
        data: {
          userId,
          conversationId,
          messageId: assistantMessage.id,
          action: 'MESSAGE_COMPLETED',
          metadata
        }
      });

      await tx.aiConversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: now }
      });

      return assistantMessage;
    });
  },

  markMessageFailed: messageId =>
    prisma.aiMessage.update({
      where: { id: messageId },
      data: { status: 'FAILED' }
    }),

  submitFeedback: async ({
    userId,
    conversationId,
    messageId,
    rating,
    comment
  }) =>
    prisma.$transaction(async tx => {
      const feedback = await tx.aiFeedback.upsert({
        where: { messageId },
        create: {
          userId,
          messageId,
          rating,
          comment
        },
        update: {
          rating,
          comment
        },
        select: {
          rating: true,
          comment: true,
          createdAt: true
        }
      });

      await tx.aiActivityLog.create({
        data: {
          userId,
          conversationId,
          messageId,
          action: 'FEEDBACK_SUBMITTED',
          metadata: {
            rating,
            commentProvided: Boolean(comment)
          }
        }
      });

      return feedback;
    })
};

module.exports = aiRepository;
