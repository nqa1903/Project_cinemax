package com.cinema.booking.controller;

import com.cinema.booking.dto.BookingRequest;
import com.cinema.booking.dto.MessageResponse;
import com.cinema.booking.entity.Booking;
import com.cinema.booking.security.UserDetailsImpl;
import com.cinema.booking.service.BookingService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@CrossOrigin(origins = "*", maxAge = 3600)
@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    @Autowired
    private BookingService bookingService;

    /**
     * POST /api/bookings/create
     * Tạo đơn đặt vé mới. Yêu cầu đăng nhập.
     */
    @PostMapping("/create")
    public ResponseEntity<?> createBooking(@Valid @RequestBody BookingRequest request,
                                           Authentication authentication) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        try {
            Booking booking = bookingService.createBooking(userDetails.getId(), request);
            return ResponseEntity.ok(booking);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new MessageResponse(e.getMessage()));
        }
    }

    /**
     * GET /api/bookings/my-bookings
     * Lấy danh sách vé của người dùng hiện tại.
     */
    @GetMapping("/my-bookings")
    public ResponseEntity<List<Booking>> getMyBookings(Authentication authentication) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        return ResponseEntity.ok(bookingService.getMyBookings(userDetails.getId()));
    }

    /**
     * GET /api/bookings/{id}
     * Xem chi tiết một đơn đặt vé (chỉ chủ sở hữu).
     */
    @GetMapping("/{id}")
    public ResponseEntity<?> getBookingById(@PathVariable Long id, Authentication authentication) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        try {
            Booking booking = bookingService.getBookingById(id, userDetails.getId());
            return ResponseEntity.ok(booking);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new MessageResponse(e.getMessage()));
        }
    }

    /**
     * PUT /api/bookings/{id}/cancel
     * Hủy đơn đặt vé. Chỉ chủ sở hữu mới được hủy.
     * Điều kiện: vé PENDING và còn ít nhất 30 phút trước suất chiếu.
     */
    @PutMapping("/{id}/cancel")
    public ResponseEntity<?> cancelBooking(@PathVariable Long id, Authentication authentication) {
        UserDetailsImpl userDetails = (UserDetailsImpl) authentication.getPrincipal();
        try {
            Booking booking = bookingService.cancelBooking(id, userDetails.getId());
            return ResponseEntity.ok(booking);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(new MessageResponse(e.getMessage()));
        }
    }
}
