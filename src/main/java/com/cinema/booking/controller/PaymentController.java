package com.cinema.booking.controller;

import com.cinema.booking.dto.MessageResponse;
import com.cinema.booking.entity.Booking;
import com.cinema.booking.entity.Payment;
import com.cinema.booking.repository.BookingRepository;
import com.cinema.booking.repository.PaymentRepository;
import com.cinema.booking.security.UserDetailsImpl;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;

@CrossOrigin(origins = "*", maxAge = 3600)
@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private PaymentRepository paymentRepository;

    /**
     * POST /api/payments/mock/{bookingId}
     * Xử lý thanh toán giả lập cho một booking.
     * Chỉ chủ sở hữu booking mới được thanh toán.
     */
    @PostMapping("/mock/{bookingId}")
    public ResponseEntity<?> processMockPayment(@PathVariable Long bookingId,
                                                 Authentication authentication) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();

        Booking booking = bookingRepository.findById(bookingId)
                .orElse(null);
        if (booking == null) {
            return ResponseEntity.badRequest().body(new MessageResponse("Không tìm thấy đơn đặt vé"));
        }

        // Kiểm tra quyền sở hữu – chỉ chủ booking mới được thanh toán
        if (!booking.getUser().getId().equals(userDetails.getId())) {
            return ResponseEntity.status(403)
                    .body(new MessageResponse("Bạn không có quyền thanh toán đơn đặt vé này"));
        }

        if ("CANCELLED".equals(booking.getStatus())) {
            return ResponseEntity.badRequest()
                    .body(new MessageResponse("Đơn đặt vé đã bị hủy, không thể thanh toán"));
        }

        if ("PAID".equals(booking.getStatus())) {
            return ResponseEntity.badRequest()
                    .body(new MessageResponse("Đơn đặt vé đã được thanh toán trước đó"));
        }

        // Kiểm tra suất chiếu chưa qua
        if (booking.getShowtime().getStartTime().isBefore(LocalDateTime.now())) {
            return ResponseEntity.badRequest()
                    .body(new MessageResponse("Suất chiếu đã diễn ra, không thể thanh toán"));
        }

        // Tạo bản ghi thanh toán
        Payment payment = Payment.builder()
                .booking(booking)
                .paymentMethod("MOCK_PAYMENT")
                .paymentTime(LocalDateTime.now())
                .amount(booking.getTotalAmount())
                .status("SUCCESS")
                .build();

        paymentRepository.save(payment);

        // Cập nhật trạng thái booking
        booking.setStatus("PAID");
        bookingRepository.save(booking);

        return ResponseEntity.ok(new MessageResponse("Thanh toán thành công! Chúc bạn xem phim vui vẻ 🎬"));
    }
}
